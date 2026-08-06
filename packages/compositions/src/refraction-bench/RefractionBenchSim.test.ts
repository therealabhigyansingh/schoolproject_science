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

  it('really does emerge parallel, at every angle and every density', () => {
    // Zero deviation is the claim of Activity 9.11. It also catches the ray
    // running out of glass and striking the base instead of the far face,
    // which turns the demonstration into an internal reflection and makes the
    // lateral shift meaningless.
    const sim = make('slab');
    for (const n of [1.3, 1.52, 2.0]) {
      for (const incidence of [0, 20, 40, 60, 70]) {
        sim.params.set('refractiveIndex', n);
        sim.params.set('incidence', incidence);
        sim.step(DT);
        expect(sim.probes.getLatest<number>('deviation')).toBeCloseTo(0, 3);
        expect(rayPolylines(sim)[0]?.points).toHaveLength(4);
      }
    }
  });

  it('bends the ray inside the glass by exactly the angle Snell predicts', () => {
    // Confirms the slider is the true angle of incidence: the traced path
    // inside the glass has to make the reported angle of refraction with the
    // face normal, which here is the horizontal.
    const sim = make('slab');
    for (const incidence of [10, 30, 50, 70]) {
      sim.params.set('incidence', incidence);
      sim.step(DT);
      const points = rayPolylines(sim)[0]?.points as readonly (readonly [number, number])[];
      const [ax, ay] = points[1] as readonly [number, number];
      const [bx, by] = points[2] as readonly [number, number];
      const inside = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      expect(inside).toBeCloseTo(sim.probes.getLatest<number>('refracted') as number, 6);
    }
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

  it('obeys D = i + e − A against the number on the slider', () => {
    // The control is labelled "angle of incidence", so it has to *be* the angle
    // of incidence at the first face — not the ray's tilt on screen. Those
    // differ by half the refracting angle, which would put the traced deviation
    // several degrees away from the textbook relation at every setting.
    const n = 1.52;
    const sim = make('prism');
    sim.params.set('refractiveIndex', n);
    for (const apex of [30, 40, 50]) {
      for (const incidence of [25, 35, 45, 55]) {
        sim.params.set('apexAngle', apex);
        sim.params.set('incidence', incidence);
        sim.step(DT);

        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const r1 = (Math.asin(Math.sin(toRad(incidence)) / n) * 180) / Math.PI;
        const e = (Math.asin(n * Math.sin(toRad(apex - r1))) * 180) / Math.PI;
        expect(sim.probes.getLatest<number>('deviation')).toBeCloseTo(incidence + e - apex, 1);
      }
    }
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
    const glass = (sim: RefractionBenchSim) =>
      (sim.getScene(0).find((n) => n.id === 'refraction-body') as { children: readonly { type: string }[] }).children.filter(
        (c) => c.type === 'polygon',
      ).length;
    expect(glass(dispersion)).toBe(1);
    expect(glass(recombination)).toBe(2);
  });

  it('draws the light arriving as one white beam, not as seven stacked colours', () => {
    // Seven coloured polylines painted over the same incident stretch render as
    // whichever was drawn last, so the "white light in" of the demonstration
    // would arrive looking violet.
    for (const scene of ['dispersion', 'recombination', 'raindrop'] as RefractionScene[]) {
      const sim = make(scene);
      sim.step(DT);
      const white = sim.getScene(0).find((n) => n.id === 'refraction-white') as { children: readonly { id: string }[] };
      expect(white.children.map((c) => c.id)).toContain('white-incident-core');

      // No coloured ray starts before the glass: they all begin at a surface.
      const startXs = rayPolylines(sim).map((r) => (r.points[0] as readonly [number, number])[0]);
      expect(Math.min(...startXs)).toBeGreaterThan(40);
    }
  });
});

/** The second prism of the recombination scene, as its three drawn corners. */
function second(sim: RefractionBenchSim): readonly (readonly [number, number])[] {
  const body = sim.getScene(0).find((n) => n.id === 'refraction-body') as { children: readonly { id: string; points?: readonly (readonly [number, number])[] }[] };
  return body.children.find((c) => c.id === 'body-outline-2')?.points as readonly (readonly [number, number])[];
}

/**
 * How far a point is from the nearest face of a triangle — zero on the outline
 * itself, whichever side of it the point falls.
 *
 * Distance to the outline rather than a point-in-triangle test, because "on the
 * exit face" is the claim being made and a face is a boundary: an inside/outside
 * answer would pass a point buried in the middle of the glass.
 */
function distanceToOutline(p: readonly [number, number], tri: readonly (readonly [number, number])[]): number {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const a = tri[i] as readonly [number, number];
    const b = tri[(i + 1) % 3] as readonly [number, number];
    const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey)));
    best = Math.min(best, Math.hypot(p[0] - (a[0] + ex * t), p[1] - (a[1] + ey * t)));
  }
  return best;
}

describe('RefractionBenchSim — recombination (P-21)', () => {
  const rangeOf = (sim: RefractionBenchSim, index: number) => {
    const values = rayPolylines(sim).map((r) => (r.points[index] as readonly [number, number])[1]);
    return Math.max(...values) - Math.min(...values);
  };

  it('sends every colour out parallel to the light that went in', () => {
    // The two prisms are a half turn apart, so their faces are parallel in
    // pairs and the second refraction undoes the first. Zero deviation is the
    // whole claim of the experiment, and it has to hold for every colour, not
    // just on average.
    const sim = make('recombination');
    for (const apex of [20, 30, 40, 44]) {
      for (const incidence of [15, 30, 45, 60]) {
        sim.params.set('apexAngle', apex);
        sim.params.set('incidence', incidence);
        sim.step(DT);
        expect(sim.probes.getLatest<number>('deviation')).toBeCloseTo(0, 2);
      }
    }
  });

  it('spreads the colours between the prisms and closes them up again after', () => {
    const sim = make('recombination');
    sim.step(DT);
    // Index 0 is the first prism's entry face, index 2 the second prism's.
    expect(rangeOf(sim, 0)).toBeLessThan(0.5);
    expect(rangeOf(sim, 2)).toBeGreaterThan(3);
  });

  it('puts a white beam back on the far side of the second prism', () => {
    const sim = make('recombination');
    sim.step(DT);
    const white = sim.getScene(0).find((n) => n.id === 'refraction-white') as { children: readonly { id: string }[] };
    expect(white.children.map((c) => c.id)).toContain('white-emergent-core');
  });

  it('carries every colour right through both prisms', () => {
    // Four points: into the first prism, out of it, into the second, and on to
    // the point inside it where they all meet. Three would mean a colour never
    // reached the second prism at all, which is what happens if the second is
    // pinned to a fixed spot.
    const sim = make('recombination');
    for (const apex of [20, 32, 44]) {
      for (const incidence of [15, 35, 60]) {
        sim.params.set('apexAngle', apex);
        sim.params.set('incidence', incidence);
        sim.step(DT);
        for (const ray of rayPolylines(sim)) expect(ray.points).toHaveLength(4);
      }
    }
  });

  it('draws every colour into the one point the white beam starts from', () => {
    // The fan has to be seen closing. The colours really do converge — the
    // spread entering the second prism is tens of units and leaving it is
    // under one — but ending them a pixel apart hides it.
    const sim = make('recombination');
    sim.step(DT);
    const ends = rayPolylines(sim).map((r) => r.points[r.points.length - 1] as readonly [number, number]);
    const first = ends[0] as readonly [number, number];
    for (const end of ends) {
      expect(end[0]).toBeCloseTo(first[0], 6);
      expect(end[1]).toBeCloseTo(first[1], 6);
    }

    const white = sim.getScene(0).find((n) => n.id === 'refraction-white') as {
      children: readonly { id: string; points?: readonly (readonly [number, number])[] }[];
    };
    const beam = white.children.find((c) => c.id === 'white-emergent-core')?.points as readonly (readonly [number, number])[];
    expect((beam[0] as readonly [number, number])[0]).toBeCloseTo(first[0], 6);
    expect((beam[0] as readonly [number, number])[1]).toBeCloseTo(first[1], 6);
  });

  it('brings the colours together at the second prism, not in the air past it', () => {
    // The prism is what recombines them. All the bending happens as the light
    // enters the glass, so the colours close on each other while they cross it
    // and arrive at the far face together — which is why white light is what
    // leaves the prism. Meeting them out beyond it would say a spectrum came
    // out and turned white in mid-air on its own.
    const sim = make('recombination');
    for (const apex of [20, 32, 44]) {
      for (const incidence of [20, 35, 55]) {
        sim.params.set('apexAngle', apex);
        sim.params.set('incidence', incidence);
        sim.step(DT);

        const meet = rayPolylines(sim)[0]?.points.at(-1) as readonly [number, number];
        expect(distanceToOutline(meet, second(sim)), `apex ${apex}, i ${incidence}`).toBeLessThan(0.5);
      }
    }
  });

  it('starts the white beam at the edge of the prism it comes out of', () => {
    // Not short of it — white light inside a prism that is still recombining
    // the colours would be drawing the answer before the working — and not past
    // it either, which would leave a gap where the light is neither.
    const sim = make('recombination');
    sim.step(DT);
    const white = sim.getScene(0).find((n) => n.id === 'refraction-white') as {
      children: readonly { id: string; points?: readonly (readonly [number, number])[] }[];
    };
    const beam = white.children.find((c) => c.id === 'white-emergent-core')?.points as readonly (readonly [number, number])[];
    expect(distanceToOutline(beam[0] as readonly [number, number], second(sim))).toBeLessThan(0.5);
    // And runs away from the glass, not back into it.
    expect(distanceToOutline(beam[1] as readonly [number, number], second(sim))).toBeGreaterThan(100);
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
  const expectGlassOnStage = (sim: RefractionBenchSim) => {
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
  };

  it('keeps the prism inside the viewBox however it is turned', () => {
    // The prism rotates with the angle of incidence now, so both controls can
    // push it off the stage rather than just one.
    const sim = make('prism', { apexAngle: { min: 20, max: 65, default: 40 } } as Partial<RefractionBenchConfig>);
    for (const apex of [20, 40, 55, 65]) {
      for (const incidence of [5, 35, 55, 75]) {
        sim.params.set('apexAngle', apex);
        sim.params.set('incidence', incidence);
        sim.step(DT);
        expectGlassOnStage(sim);
      }
    }
  });

  it('keeps both recombination prisms inside the viewBox', () => {
    // The second prism follows the beam, so where it lands depends on both
    // controls at once.
    const sim = make('recombination');
    for (const apex of [20, 30, 40, 44]) {
      for (const incidence of [15, 30, 45, 60]) {
        sim.params.set('apexAngle', apex);
        sim.params.set('incidence', incidence);
        sim.step(DT);
        expectGlassOnStage(sim);
      }
    }
  });
});

describe('RefractionBenchSim — raindrop (P-22)', () => {
  const drop = () =>
    new RefractionBenchSim({
      id: 'test-raindrop',
      title: 'Raindrop',
      scene: 'raindrop',
      impactParameter: { min: 0.15, max: 0.97, default: 0.84, step: 0.01 },
    } as RefractionBenchConfig);

  const exitAngleDeg = (points: readonly (readonly [number, number])[]): number => {
    const a = points[points.length - 2] as readonly [number, number];
    const b = points[points.length - 1] as readonly [number, number];
    return 180 - Math.abs((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
  };

  it('traces one ray per colour, as a rainbow needs', () => {
    const sim = drop();
    sim.step(DT);
    expect(rayPolylines(sim)).toHaveLength(7);
  });

  it('reflects once inside the drop before the ray leaves', () => {
    // Entry, one internal reflection, exit, outgoing tail — four points. The
    // incoming sunlight is not part of the coloured path because it is still
    // white at that stage and is drawn as one white beam. Without following the
    // partially reflected ray there would be three, and no rainbow at all.
    const sim = drop();
    sim.step(DT);
    for (const ray of rayPolylines(sim)) expect(ray.points).toHaveLength(4);
  });

  it('sends each colour back at a different angle', () => {
    const sim = drop();
    sim.step(DT);
    const rays = rayPolylines(sim);
    const red = exitAngleDeg(rays[0]?.points as readonly (readonly [number, number])[]);
    const violet = exitAngleDeg(rays[rays.length - 1]?.points as readonly (readonly [number, number])[]);
    expect(Math.abs(red - violet)).toBeGreaterThan(1);
  });

  it('puts red at 42° and violet at 40°, the angles NCERT §10.5 quotes', () => {
    // The one place in the syllabus where dispersion produces a number a
    // student can check. It follows from water's refractive index for each
    // colour and nothing else, so nothing about the drop may be exaggerated
    // for looks — and the drop has to be a real circle, since a 72-sided
    // polygon quantises the surface normal by more than the whole 2° effect.
    const sim = drop();
    sim.params.set('impactParameter', 0.86);
    sim.step(DT);
    const rays = rayPolylines(sim);
    expect(exitAngleDeg(rays[0]?.points as readonly (readonly [number, number])[])).toBeCloseTo(42.4, 0);
    expect(exitAngleDeg(rays[6]?.points as readonly (readonly [number, number])[])).toBeCloseTo(40.6, 0);
  });

  it('orders the colours smoothly, red outermost, at every impact parameter', () => {
    // Red is the least refracted, so it comes back at the largest angle at any
    // impact parameter. A jump or a swap here means a colour has taken a
    // different path through the drop than its neighbours — which is what a
    // faceted drop does, and what makes the bands cross over.
    const sim = drop();
    for (let impact = 0.2; impact <= 0.94; impact += 0.02) {
      sim.params.set('impactParameter', Number(impact.toFixed(2)));
      sim.step(DT);
      const angles = rayPolylines(sim).map((r) => exitAngleDeg(r.points));
      for (let i = 1; i < angles.length; i++) {
        expect(angles[i] as number).toBeLessThan(angles[i - 1] as number);
        expect((angles[i - 1] as number) - (angles[i] as number)).toBeLessThan(1);
      }
    }
  });

  it('turns back on itself at the rainbow angle, which is why a bow is bright', () => {
    // The returned angle is stationary near an impact parameter of 0.86: rays
    // striking anywhere around there come back together. That concentration is
    // the rainbow, and nothing sends light back at a larger angle.
    const sim = drop();
    const redAt = (impact: number) => {
      sim.params.set('impactParameter', impact);
      sim.step(DT);
      return exitAngleDeg(rayPolylines(sim)[0]?.points as readonly (readonly [number, number])[]);
    };
    const peak = redAt(0.86);
    expect(redAt(0.8)).toBeLessThan(peak);
    expect(redAt(0.92)).toBeLessThan(peak);
    // Stationary: a wide band of impact parameters returns nearly the same angle.
    expect(peak - redAt(0.82)).toBeLessThan(0.6);
  });

  it('returns light in the band a rainbow occupies', () => {
    const sim = drop();
    for (const impact of [0.5, 0.7, 0.86, 0.95]) {
      sim.params.set('impactParameter', impact);
      sim.step(DT);
      for (const ray of rayPolylines(sim)) {
        const angle = exitAngleDeg(ray.points);
        expect(angle).toBeGreaterThan(10);
        expect(angle).toBeLessThan(60);
      }
    }
  });

  it('produces finite geometry wherever the ray strikes', () => {
    const sim = drop();
    for (let impact = 0.15; impact <= 0.97; impact += 0.04) {
      sim.params.set('impactParameter', impact);
      sim.step(DT);
      expect(JSON.stringify(sim.getScene(0))).not.toContain('NaN');
    }
  });
});

describe('RefractionBenchSim — total internal reflection is actually drawn', () => {
  const fromInside = (incidence: number, n: number) => {
    const sim = make('interface', {
      incidence: { min: 0, max: 85, default: incidence },
      refractiveIndex: { min: 1.1, max: 2.5, default: n },
      allowRayFromDenser: true,
    });
    sim.params.set('fromDenser', true);
    sim.step(DT);
    return sim;
  };

  const path = (sim: RefractionBenchSim) => rayPolylines(sim)[0]?.points as readonly (readonly [number, number])[];
  const normalGroup = (sim: RefractionBenchSim) =>
    (sim.getScene(0).find((n) => n.id === 'refraction-normal') as { children: readonly { id: string }[] }).children.map((c) => c.id);

  it('turns the light back down into the glass past the critical angle', () => {
    // n = 1.1 puts the critical angle at 65.4 degrees, inside the slider range.
    const sim = fromInside(85, 1.1);
    expect(sim.probes.getFormatted('refracted')).toBe('total internal reflection');

    const points = path(sim);
    const [origin, surface, end] = points as [readonly [number, number], readonly [number, number], readonly [number, number]];
    // Arrives from below, meets the boundary, and goes back below it.
    expect(origin[1]).toBeGreaterThan(surface[1]);
    expect(surface[1]).toBeCloseTo(150, 6);
    expect(end[1]).toBeGreaterThan(surface[1]);
  });

  it('lets it out just below the critical angle, so the slider crosses a real threshold', () => {
    const out = fromInside(60, 1.1);
    expect(out.probes.getFormatted('refracted')).not.toBe('total internal reflection');
    const points = path(out);
    const surface = points[1] as readonly [number, number];
    const end = points[points.length - 1] as readonly [number, number];
    expect(end[1]).toBeLessThan(surface[1]); // escaped upwards into the air

    expect(fromInside(70, 1.1).probes.getFormatted('refracted')).toBe('total internal reflection');
  });

  it('names the reflected ray rather than leaving it unexplained', () => {
    expect(normalGroup(fromInside(85, 1.1))).toContain('tir-label');
    expect(normalGroup(fromInside(60, 1.1))).not.toContain('tir-label');
  });

  it('still sends a ray from the air down into the glass when asked to', () => {
    const sim = make('interface', { allowRayFromDenser: true });
    sim.step(DT);
    const points = path(sim);
    const surface = points[1] as readonly [number, number];
    const end = points[points.length - 1] as readonly [number, number];
    expect(surface[1]).toBeCloseTo(150, 6);
    expect(end[1]).toBeGreaterThan(surface[1]);
  });
});

describe('RefractionBenchSim — the slab reports and shows what Activity 9.11 measures', () => {
  const slab = (incidence: number) => {
    const sim = make('slab', { incidence: { min: 0, max: 70, default: incidence } });
    sim.step(DT);
    return sim;
  };

  const annotations = (sim: RefractionBenchSim) =>
    (sim.getScene(0).find((n) => n.id === 'refraction-normal') as {
      children: readonly { id: string; x1?: number; y1?: number; x2?: number; y2?: number }[];
    }).children;

  it('emerges at exactly the angle it went in at', () => {
    // The two faces are parallel, so the second refraction undoes the first.
    for (const i of [20, 40, 70]) {
      expect(Number(slab(i).probes.getFormatted('emergence'))).toBeCloseTo(i, 3);
    }
  });

  it('bends towards the normal inside the glass, so r is always less than i', () => {
    for (const i of [20, 40, 70]) {
      expect(Number(slab(i).probes.getFormatted('refracted'))).toBeLessThan(i);
    }
  });

  it('draws a displacement marker exactly as long as the displacement it reports', () => {
    for (const i of [20, 40, 70]) {
      const sim = slab(i);
      const marker = annotations(sim).find((a) => a.id === 'slab-shift-marker') as { x1: number; y1: number; x2: number; y2: number };
      const drawn = Math.hypot(marker.x2 - marker.x1, marker.y2 - marker.y1);
      expect(drawn).toBeCloseTo(Number(sim.probes.getFormatted('lateralShift')), 1);
    }
  });

  it('marks nothing for a ray along the normal, which is not displaced at all', () => {
    const sim = slab(0);
    expect(Number(sim.probes.getFormatted('lateralShift'))).toBeCloseTo(0, 6);
    expect(annotations(sim).map((a) => a.id)).not.toContain('slab-shift-marker');
    // The normals are still drawn: the angles are still measured from them.
    expect(annotations(sim).map((a) => a.id)).toContain('slab-normal-entry');
  });

  it('displaces more the more steeply the light strikes', () => {
    const shifts = [10, 30, 50, 70].map((i) => Number(slab(i).probes.getFormatted('lateralShift')));
    for (let i = 1; i < shifts.length; i++) expect(shifts[i] as number).toBeGreaterThan(shifts[i - 1] as number);
  });
});

describe('RefractionBenchSim — a prism, measured', () => {
  it('obeys D = i + e - A at every setting the slider allows', () => {
    for (const i of [15, 35, 60]) {
      for (const apex of [25, 40, 55]) {
        const sim = make('prism', { incidence: { min: 5, max: 75, default: i }, apexAngle: { min: 20, max: 60, default: apex } });
        sim.step(DT);
        const e = Number(sim.probes.getFormatted('emergence'));
        if (!Number.isFinite(e)) continue; // trapped inside; nothing emerges

        // D = i + e − A describes a ray that goes in one refracting face and
        // out the other. Widen the prism enough and it cannot escape the second
        // face at all — it is totally internally reflected and leaves through
        // the base instead, which the entry's own key points warn about. That
        // is a different path, with an extra bend in it, and the relation does
        // not apply to it.
        const bends = rayPolylines(sim)[0]?.points.length as number;
        if (bends > 4) continue;

        // And it needs a signed e. The two agree while the ray inside the glass
        // stays on the near side of the second face's normal, which is r < A —
        // the ordinary case, and the only one the syllabus draws. A wide angle
        // onto a narrow prism carries it past, and then the emergent ray tips
        // back the other way while the protractor still reads a positive angle.
        if (Number(sim.probes.getFormatted('refracted')) >= apex) continue;

        expect(Number(sim.probes.getFormatted('deviation'))).toBeCloseTo(i + e - apex, 1);
      }
    }
  });
});

describe('RefractionBenchSim — the spectrum closes forwards', () => {
  it('runs every colour on into one shared point, none of them backwards', () => {
    for (const i of [15, 30, 45, 60]) {
      const sim = make('recombination', { incidence: { min: 15, max: 60, default: i }, apexAngle: { min: 20, max: 44, default: 40 } });
      const rays = rayPolylines(sim);
      const ends = rays.map((r) => r.points[r.points.length - 1] as readonly [number, number]);

      // One merge point, shared by all seven.
      expect(new Set(ends.map((p) => `${p[0]},${p[1]}`)).size).toBe(1);

      for (const ray of rays) {
        const exit = ray.points[ray.points.length - 2] as readonly [number, number];
        const merge = ray.points[ray.points.length - 1] as readonly [number, number];
        // Downstream of the glass. Merging at the mean exit point instead sends
        // the upper colours down and the lower ones up to reach it, so the fan
        // is seen closing onto the face of the prism rather than past it.
        expect(merge[0]).toBeGreaterThan(exit[0]);
      }
    }
  });

  it('starts the white beam at that same point', () => {
    const sim = make('recombination', { incidence: { min: 15, max: 60, default: 25 }, apexAngle: { min: 20, max: 44, default: 40 } });
    const white = sim.getScene(0).find((n) => n.id === 'refraction-white') as {
      children: readonly { id: string; points?: readonly (readonly [number, number])[] }[];
    };
    const emergent = white.children.find((c) => c.id === 'white-emergent-core')?.points as readonly (readonly [number, number])[];
    const merge = rayPolylines(sim)[0]?.points.slice(-1)[0] as readonly [number, number];

    expect(emergent[0]?.[0]).toBeCloseTo(merge[0], 6);
    expect(emergent[0]?.[1]).toBeCloseTo(merge[1], 6);
  });
});
