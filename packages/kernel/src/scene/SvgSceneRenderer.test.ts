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
