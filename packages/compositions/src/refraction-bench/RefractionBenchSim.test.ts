import { describe, expect, it } from 'vitest';
import type { RefractionBenchConfig, RefractionScene } from './config.js';
import { REFRACTION_STAGE, RefractionBenchSim } from './RefractionBenchSim.js';

const DT = 1 / 60;

function rayPolylines(sim: RefractionBenchSim): { points: readonly (readonly [number, number])[]; stroke: string }[] {
  const group = sim.getScene(0).find((n) => n.id === 'refraction-rays') as {
    children: readonly { points: readonly (readonly [number, number])[]; stroke: string }[];
  };
  return [...group.children];
}

function make(scene: RefractionScene, extra: Partial<RefractionBenchConfig> = {}): RefractionBenchSim {
  return new RefractionBenchSim({
    id: `test-${scene}`,
    title: scene,
    scene,
    incidence: { min: 0, max: 80, default: 35 },
    refractiveIndex: { min: 1.1, max: 2.4, default: 1.52 },
    apexAngle: { min: 20, max: 60, default: 40 },
    depth: { min: 20, max: 120, default: 70 },
    ...extra,
  } as RefractionBenchConfig);
}

const ALL_SCENES: RefractionScene[] = ['interface', 'slab', 'prism', 'dispersion', 'recombination', 'apparent-depth'];

describe('RefractionBenchSim — every scene from config alone', () => {
  it.each(ALL_SCENES)('%s draws at least one ray with no per-scene code', (scene) => {
    const sim = make(scene);
    sim.step(DT);
    const rays = rayPolylines(sim);
    expect(rays.length).toBeGreaterThan(0);
    for (const ray of rays) expect(ray.points.length).toBeGreaterThan(1);
  });

  it.each(ALL_SCENES)('%s produces finite geometry across the whole control range', (scene) => {
    const sim = make(scene);
    for (const incidence of [0, 15, 35, 55, 75]) {
      for (const n of [1.1, 1.52, 2.4]) {
        sim.params.set('incidence', incidence);
        sim.params.set('refractiveIndex', n);
        sim.step(DT);
        expect(JSON.stringify(sim.getScene(0))).not.toContain('NaN');
      }
    }
  });

  it.each(ALL_SCENES)('%s emits globally unique scene ids', (scene) => {
    const sim = make(scene);
    sim.step(DT);
    const ids: string[] = [];
    const walk = (nodes: readonly { id: string; children?: readonly unknown[] }[]) => {
      for (const node of nodes) {
        ids.push(node.id);
        if ('children' in node && Array.isArray(node.children)) walk(node.children as readonly { id: string }[]);
      }
    };
    walk(sim.getScene(0) as readonly { id: string }[]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('RefractionBenchSim — glass slab (P-07)', () => {
  it('reports a lateral shift that grows with the angle of incidence', () => {
    const sim = make('slab');
    sim.params.set('incidence', 10);
    sim.step(DT);
    const shallow = sim.probes.getLatest<number>('lateralShift') as number;

    sim.params.set('incidence', 60);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('lateralShift')).toBeGreaterThan(shallow);
  });

  it('describes the emergent ray as parallel, which is the point of the activity', () => {
    const sim = make('slab');
    sim.step(DT);
    expect(sim.describeState()).toContain('parallel');
  });
});

describe('RefractionBenchSim — flat interface (P-08)', () => {
  it('bends towards the normal going into the denser medium', () => {
    const sim = make('interface');
    sim.params.set('incidence', 50);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('refracted')).toBeLessThan(50);
  });

  it('has no critical angle going into a denser medium', () => {
    const sim = make('interface', { allowRayFromDenser: true });
    sim.step(DT);
    expect(sim.probes.getLatest<number | null>('critical')).toBeNull();
  });

  it('reports the critical angle when the ray starts inside the glass', () => {
    const sim = make('interface', { allowRayFromDenser: true });
    sim.params.set('fromDenser', true);
    sim.step(DT);
    // Crown glass to air: about 41 degrees.
    expect(sim.probes.getLatest<number>('critical')).toBeCloseTo(41.1, 0);
  });

  it('totally internally reflects past the critical angle', () => {
    const sim = make('interface', { allowRayFromDenser: true });
    sim.params.set('fromDenser', true);
    sim.params.set('incidence', 70);
    sim.step(DT);
    expect(sim.probes.getLatest<number | null>('refracted')).toBeNull();
    expect(sim.describeState()).toContain('totally internally reflected');
  });

  it('shrinks the critical angle as the medium gets denser', () => {
    const sim = make('interface', { allowRayFromDenser: true });
    sim.params.set('fromDenser', true);
    sim.params.set('refractiveIndex', 1.33);
    sim.step(DT);
    const water = sim.probes.getLatest<number>('critical') as number;

    sim.params.set('refractiveIndex', 2.4);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('critical')).toBeLessThan(water);
  });
});

describe('RefractionBenchSim — prism (P-19)', () => {
  it('deviates more as the refracting angle grows', () => {
    const sim = make('prism');
    sim.params.set('apexAngle', 25);
    sim.step(DT);
    const narrow = sim.probes.getLatest<number>('deviation') as number;

    sim.params.set('apexAngle', 55);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('deviation')).toBeGreaterThan(narrow);
  });
});

describe('RefractionBenchSim — dispersion (P-20, P-21)', () => {
  it('traces one ray per visible colour', () => {
    const sim = make('dispersion');
    sim.step(DT);
    expect(rayPolylines(sim)).toHaveLength(7);
  });

  it('gives each colour its own stroke, so the spectrum is visible', () => {
    const sim = make('dispersion');
    sim.step(DT);
    const strokes = rayPolylines(sim).map((r) => r.stroke);
    expect(new Set(strokes).size).toBe(7);
  });

  it('separates the colours rather than drawing them on top of each other', () => {
    const sim = make('dispersion');
    sim.step(DT);
    const endpoints = rayPolylines(sim).map((r) => r.points[r.points.length - 1] as readonly [number, number]);
    const ys = endpoints.map((p) => p[1]);
    // Red and violet end up in visibly different places.
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(5);
  });

  it('draws a second prism in the recombination scene', () => {
    const dispersion = make('dispersion');
    const recombination = make('recombination');
    dispersion.step(DT);
    recombination.step(DT);
    const bodies = (sim: RefractionBenchSim) =>
      (sim.getScene(0).find((n) => n.id === 'refraction-body') as { children: readonly unknown[] }).children.length;
    expect(bodies(recombination)).toBeGreaterThan(bodies(dispersion));
  });
});

describe('RefractionBenchSim — apparent depth (P-09)', () => {
  it('makes the coin look shallower than it is', () => {
    const sim = make('apparent-depth');
    sim.params.set('depth', 100);
    sim.params.set('refractiveIndex', 1.33);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('apparentDepth')).toBeLessThan(100);
  });

  it('recovers the refractive index as real over apparent depth', () => {
    const sim = make('apparent-depth');
    sim.params.set('depth', 100);
    sim.params.set('refractiveIndex', 1.5);
    sim.step(DT);
    const apparent = sim.probes.getLatest<number>('apparentDepth') as number;
    expect(100 / apparent).toBeCloseTo(1.5, 3);
  });

  it('draws both the real and the apparent coin', () => {
    const sim = make('apparent-depth');
    sim.step(DT);
    const coins = sim.getScene(0).find((n) => n.id === 'refraction-coin') as { children: readonly { id: string }[] };
    const ids = coins.children.map((c) => c.id);
    expect(ids).toContain('coin-real');
    expect(ids).toContain('coin-apparent');
  });
});

describe('RefractionBenchSim — stage', () => {
  it('keeps the refracting body inside the viewBox for every apex angle', () => {
    const sim = make('prism');
    for (const apex of [20, 40, 60]) {
      sim.params.set('apexAngle', apex);
      sim.step(DT);
      const body = sim.getScene(0).find((n) => n.id === 'refraction-body') as {
        children: readonly { points?: readonly (readonly [number, number])[] }[];
      };
      for (const shape of body.children) {
        for (const [x, y] of shape.points ?? []) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(REFRACTION_STAGE.viewBoxWidth);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(REFRACTION_STAGE.viewBoxHeight);
        }
      }
    }
  });
});
