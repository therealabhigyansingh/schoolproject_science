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
