import type { SceneNode, Transform } from './types.js';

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

      const wantedPrev = previousSibling;
      const actualPrev = el.previousElementSibling;
      if (el.parentElement !== parentEl || actualPrev !== wantedPrev) {
        if (wantedPrev === null) {
          parentEl.insertBefore(el, parentEl.firstChild);
        } else {
          wantedPrev.after(el);
        }
      }
      previousSibling = el;

      if (node.type === 'group') {
        this.reconcileChildren(el, node.id, node.children, visited);
      }
    }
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

  private applyAttributes(el: SVGElement, node: SceneNode): void {
    if (node.className !== undefined) el.setAttribute('class', node.className);
    else el.removeAttribute('class');

    if (node.opacity !== undefined) el.setAttribute('opacity', String(node.opacity));
    else el.removeAttribute('opacity');

    const transform = transformToString(node.transform);
    if (transform) el.setAttribute('transform', transform);
    else el.removeAttribute('transform');

    if (node.interactive) el.setAttribute('pointer-events', 'auto');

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
