import type { ParticleInstance, ParticleLayerNode, SceneNode, Transform } from './types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const TAG_BY_TYPE: Record<Exclude<SceneNode['type'], 'particle-layer'>, string> = {
  group: 'g',
  circle: 'circle',
  ellipse: 'ellipse',
  rect: 'rect',
  line: 'line',
  path: 'path',
  polygon: 'polygon',
  polyline: 'polyline',
  text: 'text',
  image: 'image',
};

function transformToString(t: Transform | string | undefined): string | null {
  if (t === undefined) return null;
  if (typeof t === 'string') return t;
  const parts: string[] = [];
  if (t.x !== undefined || t.y !== undefined) parts.push(`translate(${t.x ?? 0} ${t.y ?? 0})`);
  if (t.rotate !== undefined) parts.push(`rotate(${t.rotate})`);
  if (t.scale !== undefined) parts.push(`scale(${t.scale})`);
  return parts.length ? parts.join(' ') : null;
}

function pointsToString(points: readonly (readonly [number, number])[]): string {
  return points.map(([x, y]) => `${x},${y}`).join(' ');
}

/**
 * Imperative SVG reconciler (PLAN.md §4.5). Deliberately bypasses React on
 * the hot path: `render()` is called directly from the simulation loop
 * every frame and diffs the previous scene graph against the next one,
 * creating/updating/removing real DOM nodes by stable `id`. This is what
 * keeps a 60fps simulation from paying a React re-render + reconcile cost
 * on every tick — React only mounts the `<svg>` container once.
 */
export class SvgSceneRenderer {
  private root: SVGSVGElement | null = null;
  private readonly elements = new Map<string, SVGElement>();
  private readonly parents = new Map<string, string | null>(); // id -> parent id (null = root)

  mount(root: SVGSVGElement): void {
    this.root = root;
  }

  unmount(): void {
    // Must actually remove the DOM nodes we created, not just forget about
    // them — React 19 StrictMode mounts, cleans up, and remounts every
    // component once in dev to surface exactly this kind of bug. Clearing
    // only the bookkeeping map left the first pass's elements orphaned but
    // still attached, so the remount's fresh render (finding nothing in an
    // empty `elements` map) built a second complete copy on top of them.
    for (const el of this.elements.values()) {
      el.remove();
    }
    this.root = null;
    this.elements.clear();
    this.parents.clear();
  }

  render(nodes: readonly SceneNode[]): void {
    if (!this.root) return;
    const visited = new Set<string>();
    this.reconcileChildren(this.root, null, nodes, visited);
    this.pruneUnvisited(visited);
  }

  private reconcileChildren(parentEl: Element, parentId: string | null, nodes: readonly SceneNode[], visited: Set<string>): void {
    let previousSibling: Element | null = null;

    for (const node of nodes) {
      visited.add(node.id);
      this.parents.set(node.id, parentId);

      const el = this.getOrCreateElement(node);
      this.applyAttributes(el, node);

      // A labelled group carries its `<title>` as its first child, and that
      // has to stay first for the browser to treat it as the group's name.
      // So "the head of the child list" means after the title, and a child
      // sitting immediately after it counts as being first.
      const titleEl = parentEl.firstElementChild?.tagName === 'title' ? parentEl.firstElementChild : null;
      const wantedPrev = previousSibling;
      const actualPrev = el.previousElementSibling === titleEl ? null : el.previousElementSibling;
      if (el.parentElement !== parentEl || actualPrev !== wantedPrev) {
        if (wantedPrev === null) {
          if (titleEl) titleEl.after(el);
          else parentEl.insertBefore(el, parentEl.firstChild);
        } else {
          wantedPrev.after(el);
        }
      }
      previousSibling = el;

      if (node.type === 'group') {
        this.reconcileChildren(el, node.id, node.children, visited);
      } else if (node.type === 'particle-layer' && node.renderHint !== 'canvas') {
        this.reconcileParticles(el, node, visited);
      }
    }
  }

  /**
   * Draws a `particle-layer` whose `renderHint` is `'svg'` as real SVG
   * children of the layer's `<g>`. (`'canvas'` layers are skipped here and
   * picked up by `CanvasSceneRenderer` on the overlay instead.)
   *
   * Children are keyed by index within the layer rather than by identity.
   * Particles are interchangeable — one settling grain of precipitate is not
   * distinguishable from another — so index keying reuses the same elements
   * frame to frame and only touches the DOM at the tail when the count
   * changes. Identity keying would churn every element on every frame for no
   * visible difference.
   */
  private reconcileParticles(parentEl: Element, layer: ParticleLayerNode, visited: Set<string>): void {
    layer.particles.forEach((particle, index) => {
      const id = `${layer.id}#${index}`;
      visited.add(id);
      this.parents.set(id, layer.id);

      const shape = particle.shape ?? 'circle';
      const tag = shape === 'circle' ? 'circle' : shape === 'square' ? 'rect' : 'polygon';

      let el = this.elements.get(id);
      if (el && el.tagName !== tag) {
        // A layer changed the shape it emits at this slot; the old element
        // cannot be re-used as a different tag.
        el.remove();
        this.elements.delete(id);
        el = undefined;
      }
      if (!el) {
        el = document.createElementNS(SVG_NS, tag);
        el.setAttribute('data-scene-id', id);
        this.elements.set(id, el);
      }

      applyParticleAttributes(el, particle, shape);
      if (el.parentElement !== parentEl) parentEl.appendChild(el);
    });
  }

  private getOrCreateElement(node: SceneNode): SVGElement {
    const existing = this.elements.get(node.id);
    if (existing) return existing;

    const tag = node.type === 'particle-layer' ? 'g' : TAG_BY_TYPE[node.type];
    const el = document.createElementNS(SVG_NS, tag);
    el.setAttribute('data-scene-id', node.id);
    this.elements.set(node.id, el);
    return el;
  }

  /**
   * Attaches (or removes) the hover tooltip for a node.
   *
   * An SVG `<title>` must be the element's *first* child to be treated as its
   * accessible name, and it has to be reused rather than recreated — this runs
   * every frame, and replacing the element under the pointer would make the
   * browser dismiss and re-show the tooltip continuously.
   *
   * Labelled shapes also opt into pointer events, since the default
   * `pointer-events: none` a stage may set would stop the tooltip appearing at
   * all, and a `fill="none"` outline is only hoverable on its stroke.
   */
  private applyLabel(el: SVGElement, label: string | undefined): void {
    const existing = el.firstElementChild?.tagName === 'title' ? (el.firstElementChild as SVGTitleElement) : null;

    if (label === undefined) {
      existing?.remove();
      return;
    }
    if (existing) {
      if (existing.textContent !== label) existing.textContent = label;
      return;
    }
    const title = document.createElementNS(SVG_NS, 'title');
    title.textContent = label;
    el.insertBefore(title, el.firstChild);
    el.setAttribute('pointer-events', 'visiblePainted');
  }

  private applyAttributes(el: SVGElement, node: SceneNode): void {
    if (node.className !== undefined) el.setAttribute('class', node.className);
    else el.removeAttribute('class');

    if (node.opacity !== undefined) el.setAttribute('opacity', String(node.opacity));
    else el.removeAttribute('opacity');

    const transform = transformToString(node.transform);
    if (transform) el.setAttribute('transform', transform);
    else el.removeAttribute('transform');

    if (node.interactive) el.setAttribute('pointer-events', 'auto');
    this.applyLabel(el, node.label);

    switch (node.type) {
      case 'group':
      case 'particle-layer':
        return;
      case 'circle':
        el.setAttribute('cx', String(node.cx));
        el.setAttribute('cy', String(node.cy));
        el.setAttribute('r', String(node.r));
        setOptional(el, 'fill', node.fill);
        setOptional(el, 'stroke', node.stroke);
        setOptional(el, 'stroke-width', node.strokeWidth);
        setOptional(el, 'stroke-dasharray', node.strokeDasharray);
        return;
      case 'ellipse':
        el.setAttribute('cx', String(node.cx));
        el.setAttribute('cy', String(node.cy));
        el.setAttribute('rx', String(node.rx));
        el.setAttribute('ry', String(node.ry));
        setOptional(el, 'fill', node.fill);
        setOptional(el, 'stroke', node.stroke);
        setOptional(el, 'stroke-width', node.strokeWidth);
        setOptional(el, 'stroke-dasharray', node.strokeDasharray);
        return;
      case 'rect':
        el.setAttribute('x', String(node.x));
        el.setAttribute('y', String(node.y));
        el.setAttribute('width', String(node.width));
        el.setAttribute('height', String(node.height));
        setOptional(el, 'rx', node.rx);
        setOptional(el, 'fill', node.fill);
        setOptional(el, 'stroke', node.stroke);
        setOptional(el, 'stroke-width', node.strokeWidth);
        return;
      case 'line':
        el.setAttribute('x1', String(node.x1));
        el.setAttribute('y1', String(node.y1));
        el.setAttribute('x2', String(node.x2));
        el.setAttribute('y2', String(node.y2));
        el.setAttribute('stroke', node.stroke);
        setOptional(el, 'stroke-width', node.strokeWidth);
        setOptional(el, 'stroke-dasharray', node.strokeDasharray);
        setOptional(el, 'marker-end', node.markerEnd);
        return;
      case 'path':
        el.setAttribute('d', node.d);
        setOptional(el, 'fill', node.fill ?? 'none');
        setOptional(el, 'stroke', node.stroke);
        setOptional(el, 'stroke-width', node.strokeWidth);
        setOptional(el, 'stroke-dasharray', node.strokeDasharray);
        setOptional(el, 'stroke-linecap', node.strokeLinecap);
        setOptional(el, 'marker-start', node.markerStart);
        setOptional(el, 'marker-end', node.markerEnd);
        return;
      case 'polygon':
      case 'polyline':
        el.setAttribute('points', pointsToString(node.points));
        setOptional(el, 'fill', node.fill);
        setOptional(el, 'stroke', node.stroke);
        setOptional(el, 'stroke-width', node.strokeWidth);
        return;
      case 'image':
        // `href` without the xlink: prefix — SVG 2, which every browser this
        // runs on supports, and which avoids needing setAttributeNS here.
        el.setAttribute('href', node.href);
        el.setAttribute('x', String(node.x));
        el.setAttribute('y', String(node.y));
        el.setAttribute('width', String(node.width));
        el.setAttribute('height', String(node.height));
        el.setAttribute('preserveAspectRatio', node.preserveAspectRatio ?? 'xMidYMid meet');
        return;
      case 'text':
        el.setAttribute('x', String(node.x));
        el.setAttribute('y', String(node.y));
        el.textContent = node.text;
        setOptional(el, 'font-size', node.fontSize);
        setOptional(el, 'fill', node.fill);
        setOptional(el, 'text-anchor', node.textAnchor);
        setOptional(el, 'font-weight', node.fontWeight);
        el.setAttribute('font-family', node.fontFamily === 'mono' ? 'var(--font-mono)' : 'var(--font-sans)');
        return;
    }
  }

  private pruneUnvisited(visited: Set<string>): void {
    for (const [id, el] of this.elements) {
      if (visited.has(id)) continue;
      el.remove();
      this.elements.delete(id);
      this.parents.delete(id);
    }
  }

  /** Returns the live SVG element for a node id, e.g. for measuring bounding boxes. */
  getElement(id: string): SVGElement | undefined {
    return this.elements.get(id);
  }
}

function setOptional(el: SVGElement, attr: string, value: string | number | undefined): void {
  if (value === undefined) el.removeAttribute(attr);
  else el.setAttribute(attr, String(value));
}

function applyParticleAttributes(el: SVGElement, p: ParticleInstance, shape: NonNullable<ParticleInstance['shape']>): void {
  el.setAttribute('fill', p.fill);
  setOptional(el, 'opacity', p.opacity);

  if (shape === 'circle') {
    el.setAttribute('cx', String(p.x));
    el.setAttribute('cy', String(p.y));
    el.setAttribute('r', String(p.r));
    setOptional(el, 'transform', p.rotation ? `rotate(${p.rotation} ${p.x} ${p.y})` : undefined);
    return;
  }

  if (shape === 'square') {
    el.setAttribute('x', String(p.x - p.r));
    el.setAttribute('y', String(p.y - p.r));
    el.setAttribute('width', String(p.r * 2));
    el.setAttribute('height', String(p.r * 2));
  } else {
    // Triangle pointing "up" before rotation, matching CanvasSceneRenderer so
    // a layer looks the same whichever backend draws it.
    const points: readonly (readonly [number, number])[] = [
      [p.x, p.y - p.r],
      [p.x + p.r * 0.866, p.y + p.r * 0.5],
      [p.x - p.r * 0.866, p.y + p.r * 0.5],
    ];
    el.setAttribute('points', pointsToString(points));
  }
  setOptional(el, 'transform', p.rotation ? `rotate(${p.rotation} ${p.x} ${p.y})` : undefined);
}
