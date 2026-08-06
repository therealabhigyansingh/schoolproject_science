import { describe, expect, it } from 'vitest';
import { RayOpticsBenchSim } from './RayOpticsBenchSim.js';
import type { RayOpticsBenchConfig } from './config.js';

describe('RayOpticsBenchSim: plane mirror', () => {
  const config: RayOpticsBenchConfig = {
    id: 'test-plane-mirror',
    title: 'Plane mirror',
    elementKind: 'plane-mirror',
    objectDistance: { min: 5, max: 60, default: 20 },
    objectHeight: { min: 2, max: 10, default: 5 },
  };

  it('produces a virtual, erect, same-size image at the mirrored distance', () => {
    const sim = new RayOpticsBenchSim(config);
    sim.step(1 / 60);
    const image = sim.probes.getLatest<number>('imageDistance');
    const magnification = sim.probes.getLatest<number>('magnification');
    expect(image).toBeCloseTo(20); // image distance == object distance, on the other side
    expect(magnification).toBeCloseTo(1);
  });

  it('scene emits an element group and object/image arrows without throwing', () => {
    const sim = new RayOpticsBenchSim(config);
    const scene = sim.getScene(0);
    expect(scene.length).toBeGreaterThan(0);
    expect(scene.some((n) => n.id === 'element')).toBe(true);
  });
});

describe('RayOpticsBenchSim: curved mirror (concave) matches the underlying formula', () => {
  const config: RayOpticsBenchConfig = {
    id: 'test-concave-mirror',
    title: 'Concave mirror',
    elementKind: 'curved-mirror',
    curveType: 'concave',
    allowElementTypeToggle: true,
    focalLength: { min: 5, max: 30, default: 15 },
    objectDistance: { min: 5, max: 90, default: 30 }, // object at C (2f=30) for f=15
    objectHeight: { min: 2, max: 10, default: 4 },
  };

  it('object at C produces a real, inverted, same-size image at C', () => {
    const sim = new RayOpticsBenchSim(config);
    sim.step(1 / 60);
    expect(sim.probes.getLatest<number>('imageDistance')).toBeCloseTo(-30);
    expect(sim.probes.getLatest<number>('magnification')).toBeCloseTo(-1);
  });

  it('toggling curveType to convex changes the image to virtual/erect/diminished', () => {
    const sim = new RayOpticsBenchSim(config);
    sim.params.set('curveType', 'convex' as never);
    sim.step(1 / 60);
    const m = sim.probes.getLatest<number>('magnification') as number;
    expect(m).toBeGreaterThan(0); // erect
    expect(m).toBeLessThan(1); // diminished
  });
});

describe('RayOpticsBenchSim: lens (convex)', () => {
  const config: RayOpticsBenchConfig = {
    id: 'test-convex-lens',
    title: 'Convex lens',
    elementKind: 'lens',
    curveType: 'convex',
    focalLength: { min: 5, max: 30, default: 15 },
    objectDistance: { min: 5, max: 90, default: 30 }, // object at 2F1
    objectHeight: { min: 2, max: 10, default: 4 },
  };

  it('object at 2F1 produces a real, inverted, same-size image at 2F2', () => {
    const sim = new RayOpticsBenchSim(config);
    sim.step(1 / 60);
    expect(sim.probes.getLatest<number>('imageDistance')).toBeCloseTo(30);
    expect(sim.probes.getLatest<number>('magnification')).toBeCloseTo(-1);
  });

  it('scene includes the lens symbol group', () => {
    const sim = new RayOpticsBenchSim(config);
    const scene = sim.getScene(0);
    expect(scene.some((n) => n.id === 'element')).toBe(true);
  });
});

describe('RayOpticsBenchSim: the lens is drawn as one object, not two', () => {
  const config: RayOpticsBenchConfig = {
    id: 'test-lens-drawing',
    title: 'Convex lens',
    elementKind: 'lens',
    curveType: 'convex',
    focalLength: { min: 5, max: 30, default: 15 },
    objectDistance: { min: 5, max: 90, default: 30 },
    objectHeight: { min: 2, max: 10, default: 4 },
  };

  const element = (sim: RayOpticsBenchSim) =>
    (sim.getScene(0).find((n) => n.id === 'element') as { children: readonly { id: string; fill?: string; stroke?: string }[] }).children;

  it('gives the glass a solid fill and no outline of its own', () => {
    // The arrowed symbol on top is the thing the ray construction is drawn
    // against. Outlining the body in the same colour puts a second set of lines
    // over it that mean nothing.
    const body = element(new RayOpticsBenchSim(config)).find((c) => c.id === 'element-lens-body') as { fill?: string; stroke?: string };
    expect(body.fill).toBe('var(--sci-glass)');
    expect(body.stroke).toBeUndefined();
  });

  it('still draws the symbol over it', () => {
    const ids = element(new RayOpticsBenchSim(config)).map((c) => c.id);
    expect(ids).toContain('element-lens-0');
    // And the body comes first, so the symbol sits on top of it.
    expect(ids.indexOf('element-lens-body')).toBeLessThan(ids.indexOf('element-lens-0'));
  });
});
