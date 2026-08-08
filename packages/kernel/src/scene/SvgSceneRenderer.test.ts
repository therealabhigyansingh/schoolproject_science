// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { SvgSceneRenderer } from './SvgSceneRenderer.js';
import type { SceneNode } from './types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function makeSvg(): SVGSVGElement {
  return document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
}

const scene: SceneNode[] = [
  { type: 'circle', id: 'a', cx: 1, cy: 1, r: 1, fill: '#fff' },
  { type: 'circle', id: 'b', cx: 2, cy: 2, r: 1, fill: '#fff' },
];

describe('SvgSceneRenderer', () => {
  it('renders one DOM element per scene node', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render(scene);
    expect(svg.querySelectorAll('[data-scene-id]').length).toBe(2);
  });

  it('re-rendering the same scene does not create duplicate elements', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render(scene);
    renderer.render(scene);
    renderer.render(scene);
    expect(svg.querySelectorAll('[data-scene-id]').length).toBe(2);
  });

  it(
    'unmount then mount+render again on the same <svg> does not leave a stale duplicate copy ' +
      '(regression test: React 19 StrictMode mounts, cleans up, and remounts every component once ' +
      'in dev — this is exactly that sequence)',
    () => {
      const svg = makeSvg();
      const renderer = new SvgSceneRenderer();

      renderer.mount(svg);
      renderer.render(scene);
      expect(svg.querySelectorAll('[data-scene-id]').length).toBe(2);

      renderer.unmount();
      // The orphaned first pass must be gone, not just forgotten by the renderer's bookkeeping.
      expect(svg.querySelectorAll('[data-scene-id]').length).toBe(0);

      renderer.mount(svg);
      renderer.render(scene);
      expect(svg.querySelectorAll('[data-scene-id]').length).toBe(2);
    },
  );

  it('removes elements for nodes that disappear from the scene between renders', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render(scene);
    renderer.render([scene[0] as SceneNode]);
    expect(svg.querySelectorAll('[data-scene-id]').length).toBe(1);
  });
});

/**
 * Particle layers used to render as an empty `<g>`: `reconcileChildren` only
 * recursed into `group` nodes, and `applyAttributes` returned early for
 * `particle-layer` without drawing anything. Every layer in the project uses
 * `renderHint: 'svg'`, so nothing a particle system produced was ever visible.
 *
 * The reason no test caught it is worth remembering: the simulation tests all
 * asserted against `getScene()` — the scene *data* — which was correct the
 * whole time. Only a test that looks at the rendered DOM can catch a renderer
 * that silently drops a node type.
 */
describe('SvgSceneRenderer — particle layers', () => {
  const layer = (particles: { x: number; y: number; r: number; fill: string; shape?: 'circle' | 'square' | 'triangle' }[]): SceneNode => ({
    type: 'particle-layer',
    id: 'dots',
    renderHint: 'svg',
    particles,
  });

  it('draws one SVG element per particle', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render([layer([
      { x: 1, y: 2, r: 3, fill: '#f00' },
      { x: 4, y: 5, r: 3, fill: '#f00' },
    ])]);

    const circles = svg.querySelectorAll('circle');
    expect(circles.length).toBe(2);
    expect(circles[0]?.getAttribute('cx')).toBe('1');
    expect(circles[0]?.getAttribute('r')).toBe('3');
    expect(circles[0]?.getAttribute('fill')).toBe('#f00');
  });

  it('nests the particles inside the layer group', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render([layer([{ x: 1, y: 2, r: 3, fill: '#f00' }])]);

    const group = svg.querySelector('[data-scene-id="dots"]');
    expect(group?.tagName).toBe('g');
    expect(group?.querySelectorAll('circle').length).toBe(1);
  });

  it('reuses elements across frames instead of rebuilding them', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render([layer([{ x: 1, y: 1, r: 2, fill: '#f00' }])]);
    const first = svg.querySelector('circle');

    renderer.render([layer([{ x: 9, y: 9, r: 2, fill: '#f00' }])]);
    const second = svg.querySelector('circle');

    expect(second).toBe(first); // same node, moved
    expect(second?.getAttribute('cx')).toBe('9');
  });

  it('adds and removes elements as the particle count changes', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    const dot = (i: number) => ({ x: i, y: 0, r: 1, fill: '#f00' });

    renderer.render([layer([dot(0), dot(1), dot(2)])]);
    expect(svg.querySelectorAll('circle').length).toBe(3);

    renderer.render([layer([dot(0)])]);
    expect(svg.querySelectorAll('circle').length).toBe(1);

    renderer.render([layer([dot(0), dot(1), dot(2), dot(3)])]);
    expect(svg.querySelectorAll('circle').length).toBe(4);
  });

  it('renders squares and triangles with the right tags', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render([layer([
      { x: 0, y: 0, r: 2, fill: '#f00', shape: 'square' },
      { x: 5, y: 5, r: 2, fill: '#f00', shape: 'triangle' },
    ])]);

    expect(svg.querySelectorAll('rect').length).toBe(1);
    expect(svg.querySelectorAll('polygon').length).toBe(1);
    expect(svg.querySelector('rect')?.getAttribute('width')).toBe('4');
  });

  it('leaves canvas-hinted layers alone, since the overlay draws those', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render([{ type: 'particle-layer', id: 'dense', renderHint: 'canvas', particles: [{ x: 1, y: 1, r: 1, fill: '#f00' }] }]);

    expect(svg.querySelectorAll('circle').length).toBe(0);
    expect(svg.querySelector('[data-scene-id="dense"]')).toBeTruthy();
  });

  it('removes particle elements on unmount, like every other node', () => {
    const svg = makeSvg();
    const renderer = new SvgSceneRenderer();
    renderer.mount(svg);
    renderer.render([layer([{ x: 1, y: 1, r: 1, fill: '#f00' }])]);
    renderer.unmount();
    expect(svg.querySelectorAll('circle').length).toBe(0);
  });
});

function mount(): { renderer: SvgSceneRenderer; svg: SVGSVGElement } {
  const svg = makeSvg();
  const renderer = new SvgSceneRenderer();
  renderer.mount(svg);
  return { renderer, svg };
}

describe('SvgSceneRenderer — image nodes', () => {
  it('places an image at the rect it was given, so scene coordinates are the plate’s own', () => {
    const { renderer, svg } = mount();
    renderer.render([{ type: 'image', id: 'plate', href: '/anatomy/heart.svg', x: 52, y: 177, width: 642, height: 656 }]);
    const el = svg.querySelector('[data-scene-id="plate"]') as SVGElement;
    expect(el.tagName).toBe('image');
    expect(el.getAttribute('href')).toBe('/anatomy/heart.svg');
    expect([el.getAttribute('x'), el.getAttribute('y'), el.getAttribute('width'), el.getAttribute('height')]).toEqual(['52', '177', '642', '656']);
  });

  it('defaults to the same fitting a browser gives a standalone SVG, so an overlay drawn in plate coordinates lines up', () => {
    const { renderer, svg } = mount();
    renderer.render([{ type: 'image', id: 'plate', href: '/anatomy/brain.svg', x: 0, y: 0, width: 100, height: 100 }]);
    expect((svg.querySelector('[data-scene-id="plate"]') as SVGElement).getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
  });

  it('swaps the href in place when the plate changes, rather than rebuilding the element', () => {
    const { renderer, svg } = mount();
    renderer.render([{ type: 'image', id: 'plate', href: '/anatomy/a.svg', x: 0, y: 0, width: 10, height: 10 }]);
    const first = svg.querySelector('[data-scene-id="plate"]');
    renderer.render([{ type: 'image', id: 'plate', href: '/anatomy/b.svg', x: 0, y: 0, width: 10, height: 10 }]);
    const second = svg.querySelector('[data-scene-id="plate"]');
    expect(second).toBe(first);
    expect(second?.getAttribute('href')).toBe('/anatomy/b.svg');
  });
});

describe('SvgSceneRenderer — hover labels', () => {
  it('gives a labelled shape a <title>, which is the browser tooltip', () => {
    const { renderer, svg } = mount();
    renderer.render([{ type: 'circle', id: 'lens', cx: 10, cy: 10, r: 5, label: 'Convex lens — converging' }]);
    const circle = svg.querySelector('[data-scene-id="lens"]') as SVGElement;
    expect(circle.firstElementChild?.tagName).toBe('title');
    expect(circle.firstElementChild?.textContent).toBe('Convex lens — converging');
  });

  it('makes a labelled shape hoverable even where the stage disables pointer events', () => {
    const { renderer, svg } = mount();
    renderer.render([{ type: 'path', id: 'outline', d: 'M0 0 L10 10', fill: 'none', label: 'Beaker' }]);
    expect((svg.querySelector('[data-scene-id="outline"]') as SVGElement).getAttribute('pointer-events')).toBe('visiblePainted');
  });

  it('updates the text in place rather than replacing the element under the pointer', () => {
    const { renderer, svg } = mount();
    renderer.render([{ type: 'circle', id: 'a', cx: 1, cy: 1, r: 1, label: 'first' }]);
    const before = (svg.querySelector('[data-scene-id="a"]') as SVGElement).firstElementChild;
    renderer.render([{ type: 'circle', id: 'a', cx: 1, cy: 1, r: 1, label: 'second' }]);
    const after = (svg.querySelector('[data-scene-id="a"]') as SVGElement).firstElementChild;
    expect(after).toBe(before);
    expect(after?.textContent).toBe('second');
  });

  it('removes the tooltip when the label goes away', () => {
    const { renderer, svg } = mount();
    renderer.render([{ type: 'circle', id: 'a', cx: 1, cy: 1, r: 1, label: 'gone soon' }]);
    renderer.render([{ type: 'circle', id: 'a', cx: 1, cy: 1, r: 1 }]);
    expect((svg.querySelector('[data-scene-id="a"]') as SVGElement).querySelector('title')).toBeNull();
  });

  it('keeps a labelled group’s title first, and its children after it, across frames', () => {
    // The title has to stay the first child to be the group's accessible name,
    // and the child reconciler inserts at the head — so the two have to agree,
    // or every frame either re-inserts the children or grows a second title.
    const { renderer, svg } = mount();
    const scene = (n: number) => [
      {
        type: 'group' as const,
        id: 'parts',
        label: 'The eye',
        children: Array.from({ length: n }, (_, i) => ({ type: 'circle' as const, id: `p${i}`, cx: i, cy: 0, r: 1 })),
      },
    ];
    renderer.render(scene(3));
    renderer.render(scene(3));
    const group = svg.querySelector('[data-scene-id="parts"]') as SVGElement;
    expect(group.querySelectorAll('title')).toHaveLength(1);
    expect(group.firstElementChild?.tagName).toBe('title');
    expect([...group.children].slice(1).map((c) => c.getAttribute('data-scene-id'))).toEqual(['p0', 'p1', 'p2']);
  });
});
