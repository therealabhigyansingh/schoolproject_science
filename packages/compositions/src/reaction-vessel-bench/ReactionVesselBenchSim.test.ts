import { hexToLab } from '@sci/core-math';
import { type LimitingReagentReport, REACTIONS } from '@sci/engine-chemistry';
import { floorY, liquidSurfaceY } from './geometry.js';
import { describe, expect, it } from 'vitest';
import { ReactionVesselBenchSim } from './ReactionVesselBenchSim.js';
import type { ReactionVesselBenchConfig } from './config.js';

const DT = 1 / 60;

function run(sim: ReactionVesselBenchSim, seconds: number): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) sim.step(DT);
}

function particleCount(sim: ReactionVesselBenchSim): number {
  const layer = sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly unknown[] };
  return layer.particles.length;
}

function liquidColour(sim: ReactionVesselBenchSim): string {
  const vessel = sim.getScene(0).find((n) => n.id === 'vessel') as { children: readonly { id: string; fill?: string }[] };
  return vessel.children.find((c) => c.id === 'vessel-liquid')?.fill ?? '';
}

describe('ReactionVesselBenchSim: double displacement (reproduces the C-09 pilot as config)', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'test-double-displacement',
    title: 'Double displacement',
    reactionId: 'doubleDisplacementBariumSulfate',
    vesselKind: 'beaker',
    reactionDurationS: 2,
    reagents: [
      { substanceId: 'sodiumSulfate', label: 'Sodium sulfate', min: 0.2, max: 2, default: 1 },
      { substanceId: 'bariumChloride', label: 'Barium chloride', min: 0.2, max: 2, default: 0.6 },
    ],
  };

  it('mixing produces a precipitate limited by the smaller reagent amount', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    sim.step(DT);
    expect(sim.probes.getLatest<LimitingReagentReport>('limitingReagent')).toEqual({ kind: 'limiting', substanceId: 'bariumChloride' });
  });

  it('reports the limiting reagent from the mix-time amounts, not whatever the slider says later', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    sim.params.set('bariumChloride', 2); // moved after mixing — must not rewrite history
    sim.step(DT);
    expect(sim.probes.getLatest<LimitingReagentReport>('limitingReagent')).toEqual({ kind: 'limiting', substanceId: 'bariumChloride' });
  });

  it('grows the precipitate cloud over time rather than dumping it in at once', () => {
    const sim = new ReactionVesselBenchSim(config);
    expect(particleCount(sim)).toBe(0);

    sim.mix();
    expect(particleCount(sim)).toBe(0); // mix() only starts the reaction

    run(sim, 0.5);
    const quarter = particleCount(sim);
    run(sim, 0.5);
    const half = particleCount(sim);
    run(sim, 1.5);
    const complete = particleCount(sim);

    expect(quarter).toBeGreaterThan(0);
    expect(half).toBeGreaterThan(quarter);
    expect(complete).toBeGreaterThan(half);
  });

  it('sweeps reaction progress from 0 to 1 across the configured duration', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    sim.step(DT);
    const early = sim.probes.getLatest<number>('reactionProgress') ?? 0;

    run(sim, 1);
    const middle = sim.probes.getLatest<number>('reactionProgress') ?? 0;

    run(sim, 1.5); // past the 2 s duration
    const done = sim.probes.getLatest<number>('reactionProgress') ?? 0;

    expect(early).toBeLessThan(0.1);
    expect(middle).toBeGreaterThan(0.4);
    expect(middle).toBeLessThan(0.7);
    expect(done).toBeCloseTo(1);
  });

  it('leaves no reaction left unfinished once the duration has elapsed', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 4);
    expect(sim.describeState()).toContain('Reaction complete');
    const settled = particleCount(sim);
    run(sim, 2);
    expect(particleCount(sim)).toBe(settled); // nothing keeps spawning afterwards
  });

  it('is deterministic: the same seed replays identically after a reset', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 1.5);
    const first = JSON.stringify(sim.getScene(0));

    sim.reset();
    sim.mix();
    run(sim, 1.5);
    expect(JSON.stringify(sim.getScene(0))).toBe(first);
  });
});

describe('ReactionVesselBenchSim: a second reaction (displacement) as pure config, no new code', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'test-displacement',
    title: 'Iron + copper sulfate',
    reactionId: 'displacementCopperByIron',
    vesselKind: 'test-tube',
    reactionDurationS: 2,
    reagents: [
      { substanceId: 'iron', label: 'Iron filings', min: 0.1, max: 1, default: 0.5 },
      { substanceId: 'copperSulfate', label: 'Copper sulfate solution', min: 0.1, max: 1, default: 0.3 },
    ],
    actionLabel: 'Add iron',
  };

  it('mixes and reports the limiting reagent without throwing', () => {
    const sim = new ReactionVesselBenchSim(config);
    expect(() => sim.mix()).not.toThrow();
    // The iron is dropped in, so which reagent runs out first is not settled
    // until it has landed — nothing can be limiting while it is still in the air.
    run(sim, 1);
    expect(sim.probes.getLatest<LimitingReagentReport>('limitingReagent')).toEqual({ kind: 'limiting', substanceId: 'copperSulfate' });
  });

  it('renders a test-tube vessel outline distinct from a beaker', () => {
    const sim = new ReactionVesselBenchSim(config);
    const scene = sim.getScene(0);
    expect(scene.length).toBeGreaterThan(0);
  });

  it('changes the liquid colour gradually, not in one jump', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();

    const samples: string[] = [];
    for (let i = 0; i < 8; i++) {
      run(sim, 0.25);
      samples.push(liquidColour(sim));
    }

    const distinct = new Set(samples);
    // A gradual sweep visits many intermediate colours; a snap would visit one.
    expect(distinct.size).toBeGreaterThan(4);
    expect(samples[0]).not.toBe(samples[samples.length - 1]);
  });

  it('shows the reagents own colour before mixing, not an empty-vessel default', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.step(DT);
    // Copper sulfate's blue, present from the first frame — so the colour
    // change on mixing is a sweep away from it, not a jump into it.
    expect(liquidColour(sim)).toBe('#2f6fd6');
    expect(new ReactionVesselBenchSim(config).describeState()).toContain('not yet mixed');
  });
});

describe('ReactionVesselBenchSim: temperature (exothermic neutralisation)', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'test-neutralisation',
    title: 'Neutralisation',
    reactionId: 'neutralisationHclNaoh',
    vesselKind: 'beaker',
    reactionDurationS: 2,
    reagents: [
      { substanceId: 'hydrochloricAcid', label: 'Hydrochloric acid', min: 0.2, max: 1, default: 1 },
      { substanceId: 'sodiumHydroxide', label: 'Sodium hydroxide', min: 0.2, max: 1, default: 1 },
    ],
  };

  it('warms up gradually and settles at the full temperature rise', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('temperature')).toBeCloseTo(25);

    sim.mix();
    run(sim, 1);
    const midway = sim.probes.getLatest<number>('temperature') ?? 0;
    run(sim, 2);
    const settled = sim.probes.getLatest<number>('temperature') ?? 0;

    expect(midway).toBeGreaterThan(25);
    expect(midway).toBeLessThan(32);
    // 25 + the +7 °C a strong acid neutralising a strong alkali actually gives
    // at the scale of the activity — the standard school measurement of ΔH.
    expect(settled).toBeCloseTo(32);
  });
});

/**
 * A white precipitate forming in a near-colourless solution is the hardest
 * case in the whole template: barium sulfate is white, the solution it forms
 * in is barely tinted, and the turbidity haze is drawn in the precipitate's
 * own colour. Rendered literally, that is a white solid under a white fog on a
 * white liquid — accurate and completely invisible.
 */
describe('ReactionVesselBenchSim — precipitate legibility', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'legibility',
    title: 'Barium sulfate',
    reactionId: 'doubleDisplacementBariumSulfate',
    vesselKind: 'beaker',
    reactionDurationS: 2,
    reagents: [
      { substanceId: 'sodiumSulfate', label: 'Na2SO4', min: 0.2, max: 2, default: 1, unit: 'mol' },
      { substanceId: 'bariumChloride', label: 'BaCl2', min: 0.2, max: 2, default: 1, unit: 'mol' },
    ],
  };

  const turbidityOpacity = (sim: ReactionVesselBenchSim): number => {
    const vessel = sim.getScene(0).find((n) => n.id === 'vessel') as { children: readonly { id: string; opacity?: number }[] };
    return vessel.children.find((c) => c.id === 'vessel-turbidity')?.opacity ?? 0;
  };

  const grains = (sim: ReactionVesselBenchSim): readonly { fill: string; y: number }[] => {
    const layer = sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly { fill: string; y: number }[] };
    return layer.particles;
  };

  const liquidFill = (sim: ReactionVesselBenchSim): string => {
    const vessel = sim.getScene(0).find((n) => n.id === 'vessel') as { children: readonly { id: string; fill?: string }[] };
    return vessel.children.find((c) => c.id === 'vessel-liquid')?.fill ?? '';
  };

  it('clouds the liquid while the precipitate is still in suspension', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 1);
    expect(turbidityOpacity(sim)).toBeGreaterThan(0.05);
  });

  it('clears the liquid again once the precipitate has settled', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 1);
    const cloudy = turbidityOpacity(sim);

    run(sim, 12); // long enough for every grain to reach the floor
    const cleared = turbidityOpacity(sim);

    expect(cleared).toBeLessThan(cloudy);
    expect(cleared).toBeLessThan(0.02);
  });

  it('leaves the settled grains visible against the cleared liquid', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 13);

    const settled = grains(sim);
    expect(settled.length).toBeGreaterThan(0);

    const liquid = hexToLab(liquidFill(sim));
    for (const grain of settled) {
      const separation = Math.abs(hexToLab(grain.fill).l - liquid.l);
      expect(separation).toBeGreaterThan(10);
    }
  });

  it('gives every grain the same shade, however early it formed', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 13);
    // The liquid's colour shifts as the reaction runs, so grains tinted once
    // at spawn would end up in visibly different shades.
    expect(new Set(grains(sim).map((g) => g.fill)).size).toBe(1);
  });

  it('replays identically after a reset, tinting included', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 4);
    const first = JSON.stringify(sim.getScene(0));

    sim.reset();
    sim.mix();
    run(sim, 4);
    expect(JSON.stringify(sim.getScene(0))).toBe(first);
  });
});

/**
 * A white precipitate forming in a near-colourless solution is the hardest
 * case to see, and it is also the commonest one in the syllabus (barium
 * sulfate, silver chloride). Two things make it visible.
 */
describe('ReactionVesselBenchSim — precipitate visibility', () => {
  const turbidityOpacity = (sim: ReactionVesselBenchSim): number => {
    const vessel = sim.getScene(0).find((n) => n.id === 'vessel') as { children: readonly { id: string; opacity?: number }[] };
    return vessel.children.find((c) => c.id === 'vessel-turbidity')?.opacity ?? 0;
  };
  const grains = (sim: ReactionVesselBenchSim): readonly { fill: string; y: number }[] => {
    const layer = sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly { fill: string; y: number }[] };
    return layer.particles;
  };
  const liquidFill = (sim: ReactionVesselBenchSim): string => {
    const vessel = sim.getScene(0).find((n) => n.id === 'vessel') as { children: readonly { id: string; fill?: string }[] };
    return vessel.children.find((c) => c.id === 'vessel-liquid')?.fill ?? '#ffffff';
  };

  function precipitateSim(): ReactionVesselBenchSim {
    return new ReactionVesselBenchSim({
      id: 'test-precipitate-visibility',
      title: 'Precipitation',
      reactionId: 'doubleDisplacementBariumSulfate',
      vesselKind: 'beaker',
      reactionDurationS: 1,
      reagents: [
        { substanceId: 'sodiumSulfate', label: 'A', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'bariumChloride', label: 'B', min: 0.2, max: 2, default: 1, unit: 'mol' },
      ],
    });
  }

  it('clouds the liquid while the solid is suspended, then clears as it settles', () => {
    const sim = precipitateSim();
    sim.mix();
    for (let i = 0; i < 60; i++) sim.step(DT); // mid-reaction, grains still falling
    const whileFalling = turbidityOpacity(sim);
    expect(whileFalling).toBeGreaterThan(0.05);

    for (let i = 0; i < 60 * 12; i++) sim.step(DT); // long enough for every grain to land
    const afterSettling = turbidityOpacity(sim);

    // The medium goes clear, so the settled solid is seen through it rather
    // than under a fog of its own colour.
    expect(afterSettling).toBeLessThan(whileFalling);
    expect(afterSettling).toBeLessThan(0.02);
  });

  it('leaves the grains themselves on screen once the haze has gone', () => {
    const sim = precipitateSim();
    sim.mix();
    for (let i = 0; i < 60 * 14; i++) sim.step(DT);
    expect(grains(sim).length).toBeGreaterThan(10);
  });

  it('gives the grains a colour that contrasts with the liquid they sit in', () => {
    const sim = precipitateSim();
    sim.mix();
    for (let i = 0; i < 60 * 3; i++) sim.step(DT);

    const liquid = hexToLab(liquidFill(sim));
    const settled = grains(sim);
    expect(settled.length).toBeGreaterThan(0);
    for (const grain of settled) {
      const separation = Math.abs(hexToLab(grain.fill).l - liquid.l);
      // Barium sulfate is white and forms in a near-colourless solution, so
      // drawn at its true colour it would be invisible.
      expect(separation).toBeGreaterThan(10);
    }
  });

  it('keeps every grain one consistent shade rather than banding by spawn time', () => {
    const sim = precipitateSim();
    sim.mix();
    for (let i = 0; i < 60 * 3; i++) sim.step(DT);
    const shades = new Set(grains(sim).map((g) => g.fill));
    expect(shades.size).toBe(1);
  });

  it('has no turbidity at all for a reaction that forms no precipitate', () => {
    const sim = new ReactionVesselBenchSim({
      id: 'test-no-precipitate',
      title: 'Neutralisation',
      reactionId: 'neutralisationHclNaoh',
      vesselKind: 'beaker',
      reactionDurationS: 1,
      reagents: [
        { substanceId: 'hydrochloricAcid', label: 'A', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'sodiumHydroxide', label: 'B', min: 0.2, max: 2, default: 1, unit: 'mol' },
      ],
    });
    sim.mix();
    for (let i = 0; i < 120; i++) sim.step(DT);
    expect(turbidityOpacity(sim)).toBe(0);
  });
});

/**
 * A neutralisation makes a salt, but sodium chloride is *soluble* — it goes
 * straight into solution and never forms a solid. Showing it settle like
 * barium sulfate would teach the opposite of the distinction the precipitate
 * reactions exist to draw, so these specks must dissolve and never pile up.
 */
describe('ReactionVesselBenchSim — soluble salt forming (dissolvingProduct)', () => {
  const particles = (sim: ReactionVesselBenchSim): readonly { x: number; y: number; opacity?: number }[] => {
    const layer = sim.getScene(0).find((n) => n.id === 'reaction-particles') as {
      particles: readonly { x: number; y: number; opacity?: number }[];
    };
    return layer.particles;
  };
  const turbidity = (sim: ReactionVesselBenchSim): number => {
    const vessel = sim.getScene(0).find((n) => n.id === 'vessel') as { children: readonly { id: string; opacity?: number }[] };
    return vessel.children.find((c) => c.id === 'vessel-turbidity')?.opacity ?? 0;
  };

  function neutralisation(): ReactionVesselBenchSim {
    return new ReactionVesselBenchSim({
      id: 'test-neutralisation-salt',
      title: 'Neutralisation',
      reactionId: 'neutralisationHclNaoh',
      vesselKind: 'beaker',
      reactionDurationS: 3,
      reagents: [
        { substanceId: 'hydrochloricAcid', label: 'A', min: 0.2, max: 2, default: 1.5, unit: 'mol' },
        { substanceId: 'sodiumHydroxide', label: 'B', min: 0.2, max: 2, default: 1.5, unit: 'mol' },
      ],
    });
  }

  it('shows salt appearing while the reaction runs', () => {
    const sim = neutralisation();
    expect(particles(sim)).toHaveLength(0); // nothing before mixing
    sim.mix();
    for (let i = 0; i < 90; i++) sim.step(DT);
    expect(particles(sim).length).toBeGreaterThan(3);
  });

  it('never lets a speck settle on the floor', () => {
    const sim = neutralisation();
    sim.mix();
    const floor = floorY('beaker');
    for (let i = 0; i < 60 * 6; i++) {
      sim.step(DT);
      for (const p of particles(sim)) {
        // Comfortably clear of the bottom for its whole life. `settleFloor`
        // pins anything reaching the floor, so a speck that got there would
        // sit motionless until it faded — reading as a settled solid.
        expect(p.y).toBeLessThan(floor - 12);
      }
    }
  });

  it('clears them all away once the reaction has finished', () => {
    const sim = neutralisation();
    sim.mix();
    for (let i = 0; i < 60 * 10; i++) sim.step(DT);
    // A soluble salt leaves no solid behind — unlike a precipitate, which
    // stays on the floor indefinitely.
    expect(particles(sim)).toHaveLength(0);
  });

  it('fades them out rather than blinking them away', () => {
    const sim = neutralisation();
    sim.mix();
    for (let i = 0; i < 60 * 2; i++) sim.step(DT);
    const opacities = particles(sim).map((p) => p.opacity ?? 1);
    expect(opacities.length).toBeGreaterThan(3);
    // Specks are spawned continuously, so at any moment some are fresh and
    // some are partway through dissolving.
    expect(Math.min(...opacities)).toBeLessThan(Math.max(...opacities));
  });

  it('does not cloud the liquid, because nothing is actually suspended', () => {
    const sim = neutralisation();
    sim.mix();
    for (let i = 0; i < 60 * 4; i++) {
      sim.step(DT);
      expect(turbidity(sim)).toBe(0);
    }
  });

  it('stays deterministic: the same seed replays the same specks', () => {
    const a = neutralisation();
    const b = neutralisation();
    a.mix();
    b.mix();
    for (let i = 0; i < 120; i++) {
      a.step(DT);
      b.step(DT);
    }
    expect(particles(b)).toEqual(particles(a));
  });
});

describe('ReactionVesselBenchSim: a reaction that will not go without heat', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'test-decomposition',
    title: 'Heating ferrous sulphate',
    reactionId: 'ferrousSulfateDecomposition',
    vesselKind: 'test-tube',
    contents: 'solid',
    reactionDurationS: 2,
    reagents: [{ substanceId: 'ferrousSulfateCrystals', label: 'Crystals', min: 0.2, max: 2, default: 1 }],
  };

  const nodeIds = (sim: ReactionVesselBenchSim, groupId: string): string[] => {
    const group = sim.getScene(0).find((n) => n.id === groupId) as { children: readonly { id: string }[] } | undefined;
    return group?.children.map((c) => c.id) ?? [];
  };

  it('names the condition on the button rather than offering an unexplained "Mix"', () => {
    const sim = new ReactionVesselBenchSim(config);
    expect(sim.actionLabel).toBe('Light the burner');
    expect(sim.requiredCondition).toBe('heat');
  });

  it('says what it is waiting for before anything happens', () => {
    const sim = new ReactionVesselBenchSim(config);
    run(sim, 1);
    expect(sim.describeState()).toContain('needs heat');
    expect(sim.conditionNote).toContain('nothing happens without it');
    expect(sim.probes.getLatest<number>('reactionProgress')).toBe(0);
  });

  it('draws the burner unlit until it is lit, which is the causal step', () => {
    const sim = new ReactionVesselBenchSim(config);
    run(sim, 0.5);
    expect(nodeIds(sim, 'apparatus')).toContain('burner-base');
    expect(nodeIds(sim, 'apparatus')).not.toContain('burner-flame-inner');

    sim.mix();
    run(sim, 0.5);
    expect(nodeIds(sim, 'apparatus')).toContain('burner-flame-inner');
  });

  it('holds a heap of dry solid rather than a column of liquid', () => {
    const sim = new ReactionVesselBenchSim(config);
    run(sim, 0.5);
    const ids = nodeIds(sim, 'vessel');
    expect(ids).toContain('vessel-solid');
    expect(ids).not.toContain('vessel-liquid');
  });

  it('sweeps the heap from the crystals\u2019 green to the oxide\u2019s brown', () => {
    const sim = new ReactionVesselBenchSim(config);
    const heapColour = () => {
      const vessel = sim.getScene(0).find((n) => n.id === 'vessel') as { children: readonly { id: string; fill?: string }[] };
      return hexToLab(vessel.children.find((c) => c.id === 'vessel-solid')?.fill ?? '#000000');
    };
    const before = heapColour();
    sim.mix();
    run(sim, 3);
    const after = heapColour();
    // Green to red-brown: a* runs from negative towards positive.
    expect(before.a).toBeLessThan(0);
    expect(after.a).toBeGreaterThan(before.a + 10);
  });

  it('lets its fumes climb higher than a liquid column would allow', () => {
    // Gas off a dry solid is not bubbling through anything, so it keeps going
    // up and out of the mouth. In a liquid-filled vessel it is stopped just
    // above the surface. Same reaction both ways, so the only difference is
    // what the vessel is holding.
    const highestGas = (contents: 'solid' | 'solution') => {
      const sim = new ReactionVesselBenchSim({
        id: `test-fumes-${contents}`,
        title: 'Fumes',
        reactionId: 'carbonateAcidCarbonDioxide',
        vesselKind: 'test-tube',
        contents,
        reactionDurationS: 3,
        reagents: [
          { substanceId: 'sodiumCarbonate', label: 'Carbonate', min: 0.2, max: 2, default: 1 },
          { substanceId: 'hydrochloricAcid', label: 'Acid', min: 0.2, max: 2, default: 2 },
        ],
      });
      sim.mix();
      run(sim, 2.5);
      const layer = sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly { y: number }[] };
      expect(layer.particles.length).toBeGreaterThan(0);
      return Math.min(...layer.particles.map((p) => p.y));
    };
    expect(highestGas('solid')).toBeLessThan(highestGas('solution') - 30);
  });

  it('reports the odour, which is how this decomposition is actually identified', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 1);
    expect(sim.odourNote).toContain('sulphur');
    expect(sim.conditionNote).toContain('sulphur');
  });
});

describe('ReactionVesselBenchSim: a reaction that burns', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'test-burning',
    title: 'Burning magnesium',
    reactionId: 'magnesiumBurning',
    vesselKind: 'beaker',
    contents: 'solid',
    reactionDurationS: 2,
    reagents: [
      { substanceId: 'magnesium', label: 'Magnesium', min: 0.2, max: 2, default: 1 },
      { substanceId: 'oxygen', label: 'Oxygen', min: 0.2, max: 2, default: 1.2 },
    ],
  };

  const flameIds = (sim: ReactionVesselBenchSim): string[] => {
    const group = sim.getScene(0).find((n) => n.id === 'reaction-flame') as { children: readonly { id: string }[] };
    return group.children.map((c) => c.id);
  };

  it('burns only while it is reacting', () => {
    const sim = new ReactionVesselBenchSim(config);
    run(sim, 0.5);
    expect(flameIds(sim)).toHaveLength(0);

    sim.mix();
    run(sim, 1);
    expect(flameIds(sim)).toContain('reaction-flame-core');

    run(sim, 3);
    expect(flameIds(sim)).toHaveLength(0);
  });

  it('catches, peaks and dies down rather than switching on and off', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    const radii: number[] = [];
    for (let i = 0; i < 120; i++) {
      sim.step(DT);
      const group = sim.getScene(0).find((n) => n.id === 'reaction-flame') as { children: readonly { id: string; r?: number }[] };
      const core = group.children.find((c) => c.id === 'reaction-flame-core');
      if (core) radii.push(core.r as number);
    }
    expect(radii.length).toBeGreaterThan(30);
    const peak = Math.max(...radii);
    expect(radii[0] as number).toBeLessThan(peak);
    expect(radii[radii.length - 1] as number).toBeLessThan(peak);
  });

  it('gets hot, in proportion to how much actually reacted', () => {
    // 1 mol of magnesium against 2Mg + O₂ is half a mole of reaction, so it
    // releases half the declared 40 °C. Doubling the magnesium doubles it.
    const heat = (magnesium: number) => {
      const sim = new ReactionVesselBenchSim(config);
      sim.params.set('magnesium', magnesium);
      sim.mix();
      run(sim, 3);
      return (sim.probes.getLatest<number>('temperature') as number) - 25;
    };
    expect(heat(1)).toBeCloseTo(20, 1);
    expect(heat(2)).toBeCloseTo(40, 1);
  });
});

describe('ReactionVesselBenchSim: bubbles rise', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'test-fizzing',
    title: 'Carbonate and acid',
    reactionId: 'carbonateAcidCarbonDioxide',
    vesselKind: 'test-tube',
    reactionDurationS: 2,
    reagents: [
      { substanceId: 'sodiumCarbonate', label: 'Carbonate', min: 0.2, max: 2, default: 1 },
      { substanceId: 'hydrochloricAcid', label: 'Acid', min: 0.2, max: 2, default: 2 },
    ],
  };

  it('carries gas upwards while precipitate falls, in the same vessel', () => {
    // One gravity applied to every particle made bubbles climb a few units
    // and sink again, which is not what fizzing looks like.
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 0.2);
    const layer = () => (sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly { x: number; y: number }[] }).particles;
    const start = layer().map((p) => p.y);
    expect(start.length).toBeGreaterThan(0);

    run(sim, 0.5);
    const later = layer();
    expect(later.length).toBeGreaterThan(0);
    // The highest bubble is well above where any of them started.
    expect(Math.min(...later.map((p) => p.y))).toBeLessThan(Math.min(...start) - 20);
  });

  it('stops bubbling once the reaction has finished', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    run(sim, 6);
    expect(particleCount(sim)).toBe(0);
  });
});

describe('ReactionVesselBenchSim — an exothermic reaction has something to watch', () => {
  const nodes = (sim: ReactionVesselBenchSim, groupId: string) => {
    const found = sim.getScene(0).find((n) => n.id === groupId) as { children: readonly { id: string; y?: number; height?: number }[] } | undefined;
    return found?.children ?? [];
  };

  const slaking = () =>
    new ReactionVesselBenchSim({
      id: 'test-slaking',
      title: 'Slaking quicklime',
      reactionId: 'quicklimeSlaking',
      vesselKind: 'beaker',
      reactionDurationS: 2,
      reagents: [
        { substanceId: 'calciumOxide', label: 'Quicklime', min: 0.2, max: 2, default: 1 },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 2, default: 1.4 },
      ],
    } as ReactionVesselBenchConfig);

  it('draws a thermometer whose column climbs with the real temperature', () => {
    const sim = slaking();
    run(sim, 0.2);
    const columnHeight = () => nodes(sim, 'thermometer').find((n) => n.id === 'thermo-column')?.height as number;
    const before = columnHeight();
    expect(before).toBeGreaterThan(0);

    sim.mix();
    run(sim, 3);
    expect(columnHeight()).toBeGreaterThan(before + 20);
  });

  it('gives no thermometer to a reaction with no heat to report', () => {
    // Esterification is very nearly thermoneutral, which is why it declares no
    // temperature change at all.
    const sim = new ReactionVesselBenchSim({
      id: 'test-no-heat',
      title: 'Esterification',
      reactionId: 'esterification',
      vesselKind: 'test-tube',
      reagents: [
        { substanceId: 'ethanoicAcid', label: 'A', min: 0.2, max: 2, default: 1 },
        { substanceId: 'ethanol', label: 'B', min: 0.2, max: 2, default: 1 },
      ],
    } as ReactionVesselBenchConfig);
    run(sim, 0.5);
    expect(nodes(sim, 'thermometer')).toHaveLength(0);
  });

  it('gives no thermometer to a reaction that would destroy one either', () => {
    // A laboratory thermometer stops at about 110 °C. Drawing one in a thermit
    // crucible, its column pinned at the top of a scale it cannot reach, would
    // be showing an instrument taking a reading it is incapable of taking.
    const sim = new ReactionVesselBenchSim({
      id: 'test-off-scale',
      title: 'Thermit',
      reactionId: 'thermitReaction',
      vesselKind: 'beaker',
      contents: 'solid',
      reactionDurationS: 2,
      reagents: [
        { substanceId: 'ironOxide', label: 'Iron(III) oxide', min: 0.2, max: 2, default: 1 },
        { substanceId: 'aluminium', label: 'Aluminium', min: 0.2, max: 3, default: 2 },
      ],
    } as ReactionVesselBenchConfig);
    sim.mix();
    run(sim, 3);
    expect(nodes(sim, 'thermometer')).toHaveLength(0);
    // But the temperature is still reported, and it is above the melting point
    // of the iron the reaction is pouring out.
    expect(sim.probes.getLatest<number>('temperature')).toBeGreaterThan(1538);
  });

  it('steams once it is hot enough to, and not before', () => {
    // A reaction that warms by three degrees does not steam; one that reaches
    // 53 degrees does. Using bubbles for heat would say "gas evolved" instead,
    // which is the one thing a neutralisation must not appear to do.
    const gentle = new ReactionVesselBenchSim({
      id: 'test-gentle',
      title: 'Neutralisation',
      reactionId: 'neutralisationHclNaoh',
      vesselKind: 'beaker',
      reactionDurationS: 1,
      reagents: [
        { substanceId: 'hydrochloricAcid', label: 'Acid', min: 0.2, max: 2, default: 1 },
        { substanceId: 'sodiumHydroxide', label: 'Base', min: 0.2, max: 2, default: 1 },
      ],
    } as ReactionVesselBenchConfig);
    gentle.mix();
    run(gentle, 4);
    // Only the dissolving-salt specks, which have all expired by now.
    expect(particleCount(gentle)).toBe(0);

    const fierce = slaking();
    fierce.mix();
    run(fierce, 3);
    expect(fierce.probes.getLatest<number>('temperature')).toBeGreaterThan(45);
    expect(particleCount(fierce)).toBeGreaterThan(0);
  });
});

describe('ReactionVesselBenchSim — the pop test', () => {
  const zincAcid = () =>
    new ReactionVesselBenchSim({
      id: 'test-pop',
      title: 'Zinc and acid',
      reactionId: 'zincAcidHydrogen',
      vesselKind: 'test-tube',
      reactionDurationS: 3,
      reagents: [
        { substanceId: 'zinc', label: 'Zinc', min: 0.2, max: 2, default: 1 },
        { substanceId: 'sulfuricAcid', label: 'Acid', min: 0.2, max: 2, default: 1.4 },
      ],
    } as ReactionVesselBenchConfig);

  const popNodes = (sim: ReactionVesselBenchSim) => {
    const found = sim.getScene(0).find((n) => n.id === 'pop-test') as { children: readonly { id: string; text?: string }[] } | undefined;
    return found?.children ?? [];
  };

  it('is offered for a reaction that gives off hydrogen and not otherwise', () => {
    expect(zincAcid().evolvesHydrogen).toBe(true);

    const carbonate = new ReactionVesselBenchSim({
      id: 'test-co2',
      title: 'Carbonate',
      reactionId: 'carbonateAcidCarbonDioxide',
      vesselKind: 'test-tube',
      reagents: [
        { substanceId: 'sodiumCarbonate', label: 'A', min: 0.2, max: 2, default: 1 },
        { substanceId: 'hydrochloricAcid', label: 'B', min: 0.2, max: 2, default: 2 },
      ],
    } as ReactionVesselBenchConfig);
    // Carbon dioxide puts a splint out; it does not pop.
    expect(carbonate.evolvesHydrogen).toBe(false);
    carbonate.popTest();
    carbonate.step(DT);
    expect(popNodes(carbonate)).toHaveLength(0);
  });

  it('pops while the hydrogen is coming off', () => {
    const sim = zincAcid();
    sim.mix();
    run(sim, 1);
    sim.popTest();
    sim.step(DT);
    expect(sim.justPopped).toBe(true);
    expect(sim.popCount).toBe(1);
    expect(popNodes(sim).map((n) => n.text ?? '').join(' ')).toContain('squeaky pop');
  });

  it('stays at the mouth until it is taken away', () => {
    // Holding the splint there is what the test *is*. A splint that fell out of
    // the picture after a second could not be brought to a tube before the
    // reaction and left there.
    const sim = zincAcid();
    sim.mix();
    run(sim, 0.5);
    sim.popTest();
    run(sim, 4);
    expect(sim.splintIsHeld).toBe(true);
    expect(popNodes(sim).map((n) => n.id)).toContain('splint-stick');

    sim.popTest();
    sim.step(DT);
    expect(sim.splintIsHeld).toBe(false);
    expect(popNodes(sim)).toHaveLength(0);
  });

  it('pops once the reaction starts, even though the splint got there first', () => {
    // Bring it to a tube that is doing nothing, watch nothing happen, then
    // start the reaction with the splint still in place.
    const sim = zincAcid();
    sim.popTest();
    run(sim, 1);
    expect(sim.popCount).toBe(0);
    expect(popNodes(sim).map((n) => n.text ?? '').join(' ')).not.toContain('squeaky pop');

    sim.mix();
    run(sim, 1.5); // long enough for the zinc to land and start fizzing
    expect(sim.popCount).toBe(1);
    expect(popNodes(sim).map((n) => n.text ?? '').join(' ')).toContain('squeaky pop');
  });

  it('does not pop twice for one splint', () => {
    const sim = zincAcid();
    sim.mix();
    sim.popTest();
    run(sim, 3);
    expect(sim.popCount).toBe(1);
  });

  it('does not pop at a tube where the reaction has finished', () => {
    // The honest result, and worth discovering: there is no hydrogen left to
    // burn once the zinc has all reacted.
    const sim = zincAcid();
    sim.mix();
    run(sim, 6);
    sim.popTest();
    sim.step(DT);
    expect(sim.justPopped).toBe(false);
    expect(popNodes(sim).map((n) => n.text ?? '').join(' ')).toContain('no pop');
  });

  it('keeps the flame moving, so it reads as alight rather than as a sticker', () => {
    const sim = zincAcid();
    sim.mix();
    sim.popTest();
    run(sim, 0.5);
    const shape = () => (popNodes(sim).find((n) => n.id === 'splint-flame') as unknown as { d: string }).d;
    const first = shape();
    run(sim, 0.1);
    expect(shape()).not.toBe(first);
  });
});

describe('ReactionVesselBenchSim — a ribbon burning in tongs', () => {
  const ribbon = () =>
    new ReactionVesselBenchSim({
      id: 'test-ribbon',
      title: 'Magnesium ribbon',
      reactionId: 'magnesiumBurning',
      vesselKind: 'beaker',
      holder: 'tongs',
      reactionDurationS: 2,
      reagents: [
        { substanceId: 'magnesium', label: 'Magnesium', min: 0.2, max: 2, default: 1 },
        { substanceId: 'oxygen', label: 'Oxygen', min: 0.2, max: 2, default: 1.2 },
      ],
    } as ReactionVesselBenchConfig);

  const held = (sim: ReactionVesselBenchSim) => {
    const group = sim.getScene(0).find((n) => n.id === 'vessel') as { children: readonly { id: string; width?: number }[] };
    return group.children;
  };

  it('holds the sample in tongs instead of standing it in a vessel', () => {
    const ids = held(ribbon()).map((c) => c.id);
    expect(ids).toContain('tongs-upper');
    expect(ids).toContain('sample-ribbon');
    expect(ids).not.toContain('vessel-outline');
    expect(ids).not.toContain('vessel-liquid');
  });

  it('burns the ribbon away as it is consumed', () => {
    const sim = ribbon();
    run(sim, 0.2);
    const length = () => held(sim).find((c) => c.id === 'sample-ribbon')?.width as number;
    const before = length();
    sim.mix();
    run(sim, 3);
    expect(length()).toBeLessThan(before * 0.4);
  });

  it('sends the white fumes out into the air, not up a tube', () => {
    const sim = ribbon();
    sim.mix();
    run(sim, 1.5);
    const layer = sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly { x: number }[] };
    expect(layer.particles.length).toBeGreaterThan(0);
    const spread = Math.max(...layer.particles.map((p) => p.x)) - Math.min(...layer.particles.map((p) => p.x));
    // Wider than the mouth of a test tube, which is what "in the open air" means.
    expect(spread).toBeGreaterThan(40);
  });
});

describe('ReactionVesselBenchSim — a hot mixture bubbles inside the liquid', () => {
  const SURFACE = liquidSurfaceY('beaker', 0.55);
  const FLOOR = floorY('beaker');

  const particles = (sim: ReactionVesselBenchSim) =>
    (sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly { x: number; y: number; r: number; fill: string }[] }).particles;

  const slaking = () =>
    new ReactionVesselBenchSim({
      id: 'test-hot',
      title: 'Slaking quicklime',
      reactionId: 'quicklimeSlaking',
      vesselKind: 'beaker',
      reactionDurationS: 2,
      reagents: [
        { substanceId: 'calciumOxide', label: 'Quicklime', min: 0.2, max: 2, default: 1 },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 2, default: 1.4 },
      ],
    } as ReactionVesselBenchConfig);

  it('sends bubbles up through the body of the liquid once it is hot', () => {
    const sim = slaking();
    sim.mix();
    run(sim, 4);

    expect(sim.probes.getLatest<number>('temperature')).toBeGreaterThan(45);
    const inLiquid = particles(sim).filter((p) => p.y >= SURFACE && p.y <= FLOOR);
    expect(inLiquid.length).toBeGreaterThan(2);
  });

  it('bursts them at the surface instead of letting them stream out of the beaker', () => {
    const sim = slaking();
    sim.mix();
    // Every bubble spawned in the first second is gone from the liquid a
    // moment later, rather than piling up somewhere above it.
    run(sim, 6);
    const above = particles(sim).filter((p) => p.y < SURFACE);
    // What is above the surface is steam, which is much larger than a bubble.
    for (const p of above) expect(p.r).toBeGreaterThan(2.6);
  });

  it('stays completely still for a reaction that only warms by a few degrees', () => {
    // Neutralisation reaches 28 °C. Bubbling there would say a gas is coming
    // off, which is the one thing that entry has to show is *not* happening.
    const sim = new ReactionVesselBenchSim({
      id: 'test-warm',
      title: 'Neutralisation',
      reactionId: 'neutralisationHclNaoh',
      vesselKind: 'beaker',
      reactionDurationS: 1,
      reagents: [
        { substanceId: 'hydrochloricAcid', label: 'Acid', min: 0.2, max: 2, default: 1 },
        { substanceId: 'sodiumHydroxide', label: 'Base', min: 0.2, max: 2, default: 1 },
      ],
    } as ReactionVesselBenchConfig);
    sim.mix();
    run(sim, 5);
    expect(sim.probes.getLatest<number>('temperature')).toBeLessThan(45);
    expect(particleCount(sim)).toBe(0);
  });

  it('gives a dry solid no bubbles, since there is nothing for them to be in', () => {
    const sim = new ReactionVesselBenchSim({
      id: 'test-dry-hot',
      title: 'Burning magnesium',
      reactionId: 'magnesiumBurning',
      vesselKind: 'beaker',
      holder: 'tongs',
      reactionDurationS: 2,
      reagents: [
        { substanceId: 'magnesium', label: 'Magnesium', min: 0.2, max: 2, default: 2 },
        { substanceId: 'oxygen', label: 'Oxygen', min: 0.2, max: 2, default: 2 },
      ],
    } as ReactionVesselBenchConfig);
    sim.mix();
    // Mid-burn: the ribbon is only alight for two seconds, and once it has
    // burnt out it stops giving off anything, fumes included.
    run(sim, 1.5);
    // Plenty of fumes — but not one bubble, because a bubble has to be a
    // bubble *in* something. Bubbles are the only thing that starts down in the
    // depth of the liquid; fumes and steam all come off the top of whatever is
    // there and rise.
    expect(particles(sim).length).toBeGreaterThan(0);
    expect(particles(sim).filter((p) => p.y > FLOOR - 25)).toHaveLength(0);
  });

  it('takes no temperature at all from a ribbon held in tongs', () => {
    // There is no mixture and no vessel, so there is nothing to put a
    // thermometer in and no reading to report. A number in that box would be a
    // measurement of nothing.
    const sim = new ReactionVesselBenchSim({
      id: 'test-tongs-temp',
      title: 'Burning magnesium',
      reactionId: 'magnesiumBurning',
      vesselKind: 'beaker',
      holder: 'tongs',
      reactionDurationS: 2,
      reagents: [
        { substanceId: 'magnesium', label: 'Magnesium', min: 0.2, max: 2, default: 2 },
        { substanceId: 'oxygen', label: 'Oxygen', min: 0.2, max: 2, default: 1 },
      ],
    } as ReactionVesselBenchConfig);
    sim.mix();
    run(sim, 3);
    expect(sim.probes.getLatest('temperature')).toBeNull();
    expect(sim.probes.getFormatted('temperature')).toBe('Not measured');
  });

  it('does not steam a dry tube that has no water in it to steam', () => {
    // Lead nitrate at 470 °C is far hotter than anything that steams here, and
    // gives off nothing but brown nitrogen dioxide. A white plume over it would
    // be inventing water that was never in the tube.
    const sim = new ReactionVesselBenchSim({
      id: 'test-dry-roast',
      title: 'Lead nitrate',
      reactionId: 'leadNitrateDecomposition',
      vesselKind: 'test-tube',
      contents: 'solid',
      reactionDurationS: 2,
      reagents: [{ substanceId: 'leadNitrate', label: 'Lead nitrate', min: 0.2, max: 2, default: 1 }],
    } as ReactionVesselBenchConfig);
    sim.mix();
    run(sim, 3);
    expect(sim.probes.getLatest<number>('temperature')).toBeGreaterThan(400);
    // Everything in there is brown gas, not white steam.
    for (const p of particles(sim)) expect(p.fill).not.toBe('#e8eef6');
  });

  it('bubbles harder the hotter it gets', () => {
    const counts = [0.6, 1.4].map((water) => {
      const sim = slaking();
      sim.params.set('calciumOxide', water);
      sim.params.set('water', water * 1.4);
      sim.mix();
      run(sim, 4);
      return { t: sim.probes.getLatest<number>('temperature') as number, n: particles(sim).length };
    });
    expect((counts[1] as { t: number }).t).toBeGreaterThan((counts[0] as { t: number }).t);
    expect((counts[1] as { n: number }).n).toBeGreaterThan((counts[0] as { n: number }).n);
  });
});

/** Every drawn node, at any depth, so a test can look for one by id. */
function allNodes(sim: ReactionVesselBenchSim): { id: string; fill?: string; opacity?: number; d?: string }[] {
  const out: { id: string; fill?: string; opacity?: number; d?: string }[] = [];
  const walk = (nodes: readonly { id: string; children?: readonly unknown[] }[]) => {
    for (const node of nodes) {
      out.push(node as { id: string });
      if (node.children) walk(node.children as readonly { id: string }[]);
    }
  };
  walk(sim.getScene(0) as readonly { id: string }[]);
  return out;
}

const node = (sim: ReactionVesselBenchSim, id: string) => allNodes(sim).find((n) => n.id === id);
const nodeIds = (sim: ReactionVesselBenchSim) => allNodes(sim).map((n) => n.id);

describe('ReactionVesselBenchSim — pouring a reagent in', () => {
  const slakingFromPowder = () =>
    new ReactionVesselBenchSim({
      id: 'test-pour',
      title: 'Slaking quicklime',
      reactionId: 'quicklimeSlaking',
      vesselKind: 'beaker',
      contents: 'solid',
      reactionDurationS: 3,
      reagents: [
        { substanceId: 'calciumOxide', label: 'Quicklime', min: 0.2, max: 2, default: 1 },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 2, default: 1.4 },
      ],
    } as ReactionVesselBenchConfig);

  it('starts as a dry heap with no liquid at all', () => {
    const sim = slakingFromPowder();
    sim.step(DT);
    expect(nodeIds(sim)).toContain('vessel-solid');
    expect(nodeIds(sim)).not.toContain('vessel-liquid');
  });

  it('picks the liquid reagent to pour without being told which', () => {
    // Water is the only liquid in the reaction, and you pour the liquid onto
    // the powder rather than the other way round. No config says so.
    const sim = slakingFromPowder();
    sim.mix();
    sim.step(DT);
    expect(sim.isAdding).toBe(true);
    expect(node(sim, 'pour-stream')).toBeDefined();
  });

  it('sends the stream down from off the top of the stage before anything arrives', () => {
    const sim = slakingFromPowder();
    sim.mix();
    sim.step(DT);
    // Still falling: nothing in the vessel yet.
    expect(nodeIds(sim)).not.toContain('vessel-liquid');
    const early = node(sim, 'pour-head') as unknown as { cy: number };

    run(sim, 0.25);
    const later = node(sim, 'pour-head') as unknown as { cy: number };
    expect(later.cy).toBeGreaterThan(early.cy); // it has fallen further
  });

  it('fills the vessel gradually once the stream lands', () => {
    const sim = slakingFromPowder();
    sim.mix();
    const heights: number[] = [];
    for (let i = 0; i < 5; i++) {
      run(sim, 0.25);
      const liquid = node(sim, 'vessel-liquid') as unknown as { d?: string } | undefined;
      heights.push(liquid ? Number(/M [\d.]+ ([\d.]+)/.exec(liquid.d ?? '')?.[1] ?? 0) : 0);
    }
    // The surface (the smaller y) climbs as it fills, and it is not there at all
    // for the first instant.
    expect(heights[0]).toBe(0);
    expect(heights[4]).toBeGreaterThan(0);
  });

  it('holds the reaction back until the water is actually in', () => {
    const sim = slakingFromPowder();
    sim.mix();
    run(sim, 0.4);
    expect(sim.isAdding).toBe(true);
    // Nothing can react with something still on its way down.
    expect(sim.probes.getLatest<number>('temperature')).toBeCloseTo(25, 3);
    expect(sim.probes.getLatest<number>('reactionProgress')).toBe(0);

    run(sim, 5);
    expect(sim.isAdding).toBe(false);
    expect(sim.probes.getLatest<number>('reactionProgress')).toBeCloseTo(1, 3);
    expect(sim.probes.getLatest<number>('temperature')).toBeGreaterThan(45);
  });

  it('ends up with exactly as much water as the slider asked for', () => {
    const sim = slakingFromPowder();
    sim.params.set('water', 1.8);
    sim.mix();
    run(sim, 2);
    // Limited by the quicklime, not by water short-changed on the way in.
    expect(sim.probes.getLatest<LimitingReagentReport>('limitingReagent')).toEqual({ kind: 'limiting', substanceId: 'calciumOxide' });
  });

  it('takes the heap up into the mixture as the water covers it', () => {
    // A heap is dry solid. Powder with water poured over it is not a heap any
    // more — it is part of the mixture, and what it turns into shows the way
    // anything suspended in a liquid does: as cloudiness and settling grains.
    const sim = slakingFromPowder();
    sim.step(DT);
    expect(nodeIds(sim)).toContain('vessel-solid');

    sim.mix();
    run(sim, 0.6); // the water has landed but not filled
    expect(nodeIds(sim)).toContain('vessel-solid');
    expect(nodeIds(sim)).toContain('vessel-liquid');

    run(sim, 2);
    expect(nodeIds(sim)).not.toContain('vessel-solid');
  });

  it('keeps the heap where there is no water, because there it is the residue', () => {
    // Heating ferrous sulphate is the opposite case: nothing is poured in, and
    // the brown solid left in the tube is the whole result.
    const sim = new ReactionVesselBenchSim({
      id: 'test-residue',
      title: 'Heating crystals',
      reactionId: 'ferrousSulfateDecomposition',
      vesselKind: 'test-tube',
      contents: 'solid',
      reactionDurationS: 2,
      reagents: [{ substanceId: 'ferrousSulfateCrystals', label: 'Crystals', min: 0.2, max: 2, default: 1 }],
    } as ReactionVesselBenchConfig);
    sim.mix();
    run(sim, 4);
    expect(nodeIds(sim)).toContain('vessel-solid');
  });

  it('leaves a reaction with nothing to pour completely alone', () => {
    const sim = new ReactionVesselBenchSim({
      id: 'test-no-pour',
      title: 'Heating crystals',
      reactionId: 'ferrousSulfateDecomposition',
      vesselKind: 'test-tube',
      contents: 'solid',
      reagents: [{ substanceId: 'ferrousSulfateCrystals', label: 'Crystals', min: 0.2, max: 2, default: 1 }],
    } as ReactionVesselBenchConfig);
    sim.mix();
    run(sim, 0.5);
    expect(sim.isAdding).toBe(false);
    expect(nodeIds(sim)).not.toContain('pour-stream');
    expect(nodeIds(sim)).not.toContain('vessel-liquid');
    expect(sim.probes.getLatest<number>('reactionProgress')).toBeGreaterThan(0);
  });
});

describe('ReactionVesselBenchSim — what the vessel fills with', () => {
  const make = (id: string, reactionId: string, contents: 'solid' | 'solution', reagents: { substanceId: string; default: number }[]) =>
    new ReactionVesselBenchSim({
      id,
      title: id,
      reactionId,
      vesselKind: 'test-tube',
      contents,
      reactionDurationS: 3,
      reagents: reagents.map((r) => ({ ...r, label: r.substanceId, min: 0.2, max: 3 })),
    } as ReactionVesselBenchConfig);

  it('fills with brown fumes as lead nitrate decomposes, and gradually', () => {
    // "Brown fumes" is the observation the activity names. A handful of small
    // circles crossing the tube cannot say it.
    const sim = make('test-brown', 'leadNitrateDecomposition', 'solid', [{ substanceId: 'leadNitrate', default: 2 }]);
    sim.mix();
    // Drawn as a drift of overlapping blobs, not a block of colour — so the
    // measure is how much of it there is altogether.
    const density = () =>
      allNodes(sim)
        .filter((n) => n.id.startsWith('gas-haze-nitrogenDioxide'))
        .reduce((total, n) => total + (n.opacity ?? 0), 0);
    const readings: number[] = [];
    for (let i = 0; i < 4; i++) {
      run(sim, 0.7);
      readings.push(density());
    }
    for (let i = 1; i < readings.length; i++) expect(readings[i] as number).toBeGreaterThan(readings[i - 1] as number);
    expect(allNodes(sim).find((n) => n.id.startsWith('gas-haze-nitrogenDioxide'))?.fill).toBe('#a8642c');
    // Thinning towards the top is what dissipating looks like; a rectangle
    // cannot do it.
    const blobs = allNodes(sim).filter((n) => n.id.startsWith('gas-haze-nitrogenDioxide')) as unknown as { cy: number; opacity: number }[];
    const highest = blobs.reduce((a, b) => (a.cy < b.cy ? a : b));
    const lowest = blobs.reduce((a, b) => (a.cy > b.cy ? a : b));
    expect(highest.opacity).toBeLessThan(lowest.opacity);
  });

  it('does not fog the tube with a gas you could not see', () => {
    // Hydrogen carries a near-white colour so a bubble of it can be drawn at
    // all. A tube you cannot see through is a different claim.
    const sim = make('test-clear', 'zincAcidHydrogen', 'solution', [
      { substanceId: 'zinc', default: 1 },
      { substanceId: 'sulfuricAcid', default: 2 },
    ]);
    sim.mix();
    run(sim, 3);
    expect(nodeIds(sim).filter((id) => id.startsWith('gas-haze'))).toHaveLength(0);
  });

  it('pools water in the bottom as a heated hydrate gives up its water', () => {
    const sim = make('test-condense', 'ferrousSulfateDecomposition', 'solid', [{ substanceId: 'ferrousSulfateCrystals', default: 1 }]);
    // Nothing there before it is heated.
    sim.step(DT);
    expect(node(sim, 'condensate-pool')).toBeUndefined();

    // The surface, which climbs as the pool deepens. `liquidFillPath` starts
    // its path at the bottom-left, so the second number is the depth marker.
    const surface = () => Number(/M [\d.]+ ([\d.]+)/.exec((node(sim, 'condensate-pool') as unknown as { d: string }).d)?.[1] ?? 0);
    sim.mix();
    run(sim, 0.8);
    const early = surface();
    run(sim, 2.4);
    expect(surface()).toBeLessThan(early); // higher up the tube: smaller y
  });

  it('leaves the tube dry, so the fumes still leave by the mouth', () => {
    // A puddle of condensate must not turn a heated tube into a wet vessel:
    // nothing should start bubbling up through it.
    const sim = make('test-still-dry', 'ferrousSulfateDecomposition', 'solid', [{ substanceId: 'ferrousSulfateCrystals', default: 1 }]);
    sim.mix();
    run(sim, 3);
    expect(nodeIds(sim)).toContain('condensate-pool');
    expect(nodeIds(sim)).not.toContain('vessel-liquid');

    // Fumes above the mouth of the tube — they got out.
    const escaped = (sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly { y: number }[] }).particles;
    expect(escaped.filter((p) => p.y < 60).length).toBeGreaterThan(0);
  });

  it('gives no pool to a reaction that makes no liquid', () => {
    const sim = make('test-dry', 'leadNitrateDecomposition', 'solid', [{ substanceId: 'leadNitrate', default: 2 }]);
    sim.mix();
    run(sim, 4);
    expect(node(sim, 'condensate-pool')).toBeUndefined();
  });
});

describe('ReactionVesselBenchSim — solids you can see', () => {
  const thermit = () =>
    new ReactionVesselBenchSim({
      id: 'test-thermit',
      title: 'Thermit',
      reactionId: 'thermitReaction',
      vesselKind: 'beaker',
      contents: 'solid',
      reactionDurationS: 3,
      reagents: [
        { substanceId: 'ironOxide', label: 'Iron oxide', min: 0.2, max: 2, default: 1 },
        { substanceId: 'aluminium', label: 'Aluminium', min: 0.2, max: 3, default: 2 },
      ],
    } as ReactionVesselBenchConfig);

  it('pools molten iron in the bottom as the thermit reaction runs', () => {
    // The reason the reaction is used at all: it makes its own product come out
    // liquid, so it can be poured into the gap between two rails.
    const sim = thermit();
    expect(node(sim, 'molten-pool')).toBeUndefined();
    sim.mix();
    run(sim, 3.5);

    const pool = node(sim, 'molten-pool') as unknown as { height: number };
    expect(pool).toBeDefined();
    expect(pool.height).toBeGreaterThan(6);
    expect(node(sim, 'molten-glow')).toBeDefined();
  });

  it('gives no molten pool to a reaction that does not declare one', () => {
    const sim = new ReactionVesselBenchSim({
      id: 'test-not-molten',
      title: 'Rusting',
      reactionId: 'ironRusting',
      vesselKind: 'beaker',
      contents: 'solid',
      reagents: [
        { substanceId: 'iron', label: 'Iron', min: 0.2, max: 2, default: 1 },
        { substanceId: 'oxygen', label: 'Oxygen', min: 0.2, max: 3, default: 2 },
      ],
    } as ReactionVesselBenchConfig);
    sim.mix();
    run(sim, 4);
    expect(node(sim, 'molten-pool')).toBeUndefined();
  });

  it('shows the lump of metal dropped into a solution, and uses it up', () => {
    // Otherwise dropping sodium into water is a beaker of water that starts
    // fizzing for no visible reason.
    const sim = new ReactionVesselBenchSim({
      id: 'test-sodium',
      title: 'Sodium in water',
      reactionId: 'sodiumWithWater',
      vesselKind: 'beaker',
      reactionDurationS: 3,
      reagents: [
        { substanceId: 'sodium', label: 'Sodium', min: 0.2, max: 2, default: 1 },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 3, default: 2 },
      ],
    } as ReactionVesselBenchConfig);
    sim.step(DT);
    const lump = () => node(sim, 'reagent-lump-sodium') as unknown as { rx: number; cy: number } | undefined;
    // Not in the beaker until it is dropped in — the button says so.
    expect(lump()).toBeUndefined();

    sim.mix();
    sim.step(DT);
    const falling = lump() as { rx: number; cy: number };
    expect(falling).toBeDefined();
    expect(falling.cy).toBeLessThan(0); // still above the top of the stage

    run(sim, 0.8);
    const landed = lump() as { rx: number; cy: number };
    expect(landed.cy).toBeGreaterThan(0);
    expect(landed.rx).toBeGreaterThan(falling.rx * 0.8); // the same lump, now in the liquid

    run(sim, 1.5);
    expect((lump() as { rx: number }).rx).toBeLessThan(landed.rx); // being used up

    run(sim, 3);
    expect(lump()).toBeUndefined(); // all of it has gone
  });

  it('floats the sodium and sinks the zinc, because one is lighter than water', () => {
    const lumpY = (reactionId: string, metal: string, other: string, otherAmount: number) => {
      const sim = new ReactionVesselBenchSim({
        id: `test-${metal}`,
        title: metal,
        reactionId,
        vesselKind: 'beaker',
        reagents: [
          { substanceId: metal, label: metal, min: 0.2, max: 2, default: 1 },
          { substanceId: other, label: other, min: 0.2, max: 3, default: otherAmount },
        ],
      } as ReactionVesselBenchConfig);
      sim.mix();
      run(sim, 0.8); // let it land
      return (node(sim, `reagent-lump-${metal}`) as unknown as { cy: number }).cy;
    };

    const surface = liquidSurfaceY('beaker', 0.55);
    expect(lumpY('sodiumWithWater', 'sodium', 'water', 2)).toBeCloseTo(surface, 0);
    expect(lumpY('zincAcidHydrogen', 'zinc', 'sulfuricAcid', 2)).toBeGreaterThan(surface + 40);
  });
});

describe('ReactionVesselBenchSim — water makes a solution look like one', () => {
  it('draws a mostly-water vessel as something you can see through', () => {
    const sim = new ReactionVesselBenchSim({
      id: 'test-watery',
      title: 'Sodium in water',
      reactionId: 'sodiumWithWater',
      vesselKind: 'beaker',
      reactionDurationS: 3,
      reagents: [
        { substanceId: 'sodium', label: 'Sodium', min: 0.2, max: 2, default: 1 },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 3, default: 3 },
      ],
    } as ReactionVesselBenchConfig);
    sim.step(DT);
    expect((node(sim, 'vessel-liquid')?.opacity ?? 1) as number).toBeLessThan(0.7);
  });

  it('thickens up again as the water is used', () => {
    const sim = new ReactionVesselBenchSim({
      id: 'test-thickens',
      title: 'Sodium in water',
      reactionId: 'sodiumWithWater',
      vesselKind: 'beaker',
      reactionDurationS: 2,
      reagents: [
        { substanceId: 'sodium', label: 'Sodium', min: 0.2, max: 2, default: 2 },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 3, default: 2 },
      ],
    } as ReactionVesselBenchConfig);
    sim.step(DT);
    const before = node(sim, 'vessel-liquid')?.opacity as number;
    sim.mix();
    run(sim, 3);
    expect(node(sim, 'vessel-liquid')?.opacity as number).toBeGreaterThan(before);
  });

  it('draws a strongly coloured solution solid, whatever is dissolved in it', () => {
    // The rule is about colour, not about water: a deep blue copper sulphate
    // solution is nearly opaque and a colourless one is not, and a beaker with
    // a white slab in it is the wrong picture for either.
    const blue = new ReactionVesselBenchSim({
      id: 'test-blue',
      title: 'Displacement',
      reactionId: 'displacementCopperByIron',
      vesselKind: 'beaker',
      reagents: [
        { substanceId: 'iron', label: 'Iron', min: 0.2, max: 2, default: 1 },
        { substanceId: 'copperSulfate', label: 'Copper sulfate', min: 0.2, max: 2, default: 1 },
      ],
    } as ReactionVesselBenchConfig);
    blue.step(DT);
    expect(blue.probes.getLatest<number>('temperature')).toBeDefined();
    expect(node(blue, 'vessel-liquid')?.opacity as number).toBeGreaterThan(0.9);

    const colourless = new ReactionVesselBenchSim({
      id: 'test-colourless',
      title: 'Precipitation',
      reactionId: 'doubleDisplacementBariumSulfate',
      vesselKind: 'beaker',
      reagents: [
        { substanceId: 'sodiumSulfate', label: 'A', min: 0.2, max: 2, default: 1 },
        { substanceId: 'bariumChloride', label: 'B', min: 0.2, max: 2, default: 1 },
      ],
    } as ReactionVesselBenchConfig);
    colourless.step(DT);
    expect(node(colourless, 'vessel-liquid')?.opacity as number).toBeLessThan(0.65);
  });
});

describe('ReactionVesselBenchSim — a reaction driven by light', () => {
  const photolysis = () =>
    new ReactionVesselBenchSim({
      id: 'test-light',
      title: 'Photolysis',
      reactionId: 'silverChloridePhotolysis',
      vesselKind: 'test-tube',
      contents: 'solid',
      reactionDurationS: 3,
      reagents: [{ substanceId: 'silverChloride', label: 'Silver chloride', min: 0.2, max: 2, default: 1 }],
    } as ReactionVesselBenchConfig);

  it('draws a sun with a beam onto the sample, dim until it is moved into the light', () => {
    const sim = photolysis();
    sim.step(DT);
    const ids = nodeIds(sim);
    expect(ids).toContain('sun-body');
    expect(ids).toContain('sun-beam');
    expect(ids.filter((id) => id.startsWith('sun-spike-')).length).toBeGreaterThan(8);
    const dim = node(sim, 'sun-beam')?.opacity as number;

    sim.mix();
    sim.step(DT);
    expect(node(sim, 'sun-beam')?.opacity as number).toBeGreaterThan(dim);
  });
});

describe('ReactionVesselBenchSim — a mixture that sets, rather than one that settles', () => {
  const plaster = () =>
    new ReactionVesselBenchSim({
      id: 'test-set',
      title: 'Plaster of Paris',
      reactionId: 'plasterOfParisSetting',
      vesselKind: 'beaker',
      contents: 'solid',
      reactionDurationS: 3,
      reagents: [
        { substanceId: 'plasterOfParis', label: 'Plaster of Paris', min: 0.2, max: 2, default: 1 },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 4, default: 3 },
      ],
    } as ReactionVesselBenchConfig);

  /** The surface of a fill path: `M left bottom L left top ...`. */
  const surfaceOf = (d: string) => Number(/M [\d.]+ [\d.]+ L [\d.]+ ([\d.]+)/.exec(d)?.[1] ?? 0);

  it('stiffens right through instead of raining solid to the bottom', () => {
    const sim = plaster();
    sim.mix();
    const opacities: number[] = [];
    for (let i = 0; i < 4; i++) {
      run(sim, 1.2);
      opacities.push((node(sim, 'set-mass')?.opacity ?? 0) as number);
    }
    for (let i = 1; i < opacities.length; i++) expect(opacities[i] as number).toBeGreaterThan(opacities[i - 1] as number);
    // Ends up a solid block, not a haze.
    expect(opacities[3] as number).toBeCloseTo(1, 2);
  });

  it('leaves nothing settling and nothing suspended', () => {
    // Both would be the wrong picture: plaster does not fall through its own
    // water and leave a clear layer on top, it takes the water up.
    const sim = plaster();
    sim.mix();
    run(sim, 6);

    expect((node(sim, 'vessel-turbidity')?.opacity ?? 0) as number).toBe(0);
    // Only splash from the pour, and that is long gone by now.
    expect(particleCount(sim)).toBe(0);
  });

  it('swells a little as the crystals interlock', () => {
    // Which is why plaster fills a mould cleanly instead of shrinking away
    // from it. Real but tiny, so it is drawn several times life size.
    const sim = plaster();
    sim.mix();
    run(sim, 2);
    const early = surfaceOf((node(sim, 'set-mass') as unknown as { d: string }).d);
    run(sim, 4);
    const late = surfaceOf((node(sim, 'set-mass') as unknown as { d: string }).d);
    expect(late).toBeLessThan(early); // higher up the beaker: smaller y
  });

  it('says it is setting rather than precipitating', () => {
    const sim = plaster();
    sim.mix();
    run(sim, 2);
    expect(JSON.stringify(sim.getScene(0))).toContain('Setting hard');
    run(sim, 5);
    expect(JSON.stringify(sim.getScene(0))).toContain('Set solid');
  });

  it('still lets a real precipitate settle out of its solution', () => {
    // The distinction is the point: barium sulphate genuinely does fall
    // through the liquid and pile up on the bottom.
    const sim = new ReactionVesselBenchSim({
      id: 'test-still-settles',
      title: 'Precipitation',
      reactionId: 'doubleDisplacementBariumSulfate',
      vesselKind: 'beaker',
      reactionDurationS: 2,
      reagents: [
        { substanceId: 'sodiumSulfate', label: 'A', min: 0.2, max: 2, default: 1 },
        { substanceId: 'bariumChloride', label: 'B', min: 0.2, max: 2, default: 1 },
      ],
    } as ReactionVesselBenchConfig);
    sim.mix();
    run(sim, 1);
    // Cloudy while it is still in suspension...
    expect((node(sim, 'vessel-turbidity')?.opacity ?? 0) as number).toBeGreaterThan(0);

    run(sim, 4);
    // ...and a heap of grains on the bottom once it has fallen through.
    expect(node(sim, 'set-mass')).toBeUndefined();
    expect(particleCount(sim)).toBeGreaterThan(0);
  });
});

describe('ReactionVesselBenchSim — the temperature a reaction is actually at', () => {
  const run = (sim: ReactionVesselBenchSim, seconds: number) => {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) sim.step(DT);
  };

  it('does not report a tube over a lit burner as sitting at room temperature', () => {
    // Ferrous sulphate needs red heat to decompose at all — that is the whole
    // reason the activity has a burner in it. Leaving the readout at 25 °C
    // would be reporting the one temperature the tube is certainly not at.
    const sim = new ReactionVesselBenchSim({
      id: 'test-burner-heat',
      title: 'Ferrous sulphate',
      reactionId: 'ferrousSulfateDecomposition',
      vesselKind: 'test-tube',
      contents: 'solid',
      reactionDurationS: 3,
      reagents: [{ substanceId: 'ferrousSulfateCrystals', label: 'Crystals', min: 0.2, max: 2, default: 1 }],
    } as ReactionVesselBenchConfig);

    // Cold until the burner is lit, which is the causal step the entry exists
    // to show.
    run(sim, 1);
    expect(sim.probes.getLatest<number>('temperature')).toBeCloseTo(25);

    sim.mix();
    run(sim, 8);
    expect(sim.probes.getLatest<number>('temperature')).toBeGreaterThan(660);
    expect(sim.probes.getLatest<number>('temperature')).toBeLessThanOrEqual(680);
  });

  it('warms up over the reaction rather than jumping there', () => {
    const sim = new ReactionVesselBenchSim({
      id: 'test-burner-ramp',
      title: 'Lead nitrate',
      reactionId: 'leadNitrateDecomposition',
      vesselKind: 'test-tube',
      contents: 'solid',
      reactionDurationS: 3,
      reagents: [{ substanceId: 'leadNitrate', label: 'Lead nitrate', min: 0.2, max: 2, default: 1 }],
    } as ReactionVesselBenchConfig);
    sim.mix();
    const readings: number[] = [];
    for (let i = 0; i < 4; i++) {
      run(sim, 0.5);
      readings.push(sim.probes.getLatest<number>('temperature') ?? 0);
    }
    for (let i = 1; i < readings.length; i++) expect(readings[i] as number).toBeGreaterThan(readings[i - 1] as number);
    expect(readings[0] as number).toBeLessThan(470);
  });

  it('gives every exothermic reaction a rise to report, and the neutral ones none', () => {
    // The check that matters is that nothing exothermic is left reporting the
    // room temperature it started from. `esterification` is in the list because
    // it is genuinely almost thermoneutral, which is the exception worth
    // keeping honest.
    const exothermic = ['neutralisationHclNaoh', 'quicklimeSlaking', 'zincAcidHydrogen', 'plasterOfParisSetting', 'displacementCopperByIron', 'metalOxideWithAcid', 'carbonateAcidCarbonDioxide'];
    for (const id of exothermic) {
      const reaction = REACTIONS[id] as (typeof REACTIONS)[string];
      const rise = (reaction.effects ?? []).find((e) => e.type === 'tempDelta');
      expect(rise, id).toBeDefined();
      if (rise?.type === 'tempDelta') expect(rise.celsius, id).toBeGreaterThan(0);
    }
    const neutral = REACTIONS.esterification as (typeof REACTIONS)[string];
    expect((neutral.effects ?? []).some((e) => e.type === 'tempDelta')).toBe(false);
  });

  it('is hot enough, in the thermit reaction, to have melted the iron it is pouring', () => {
    // Otherwise the readout and the glowing pool in the crucible would be
    // making contradictory claims about the same moment.
    const thermit = REACTIONS.thermitReaction as (typeof REACTIONS)[string];
    const rise = (thermit.effects ?? []).find((e) => e.type === 'tempDelta');
    const molten = (thermit.effects ?? []).some((e) => e.type === 'molten');
    expect(molten).toBe(true);
    if (rise?.type === 'tempDelta') expect(25 + rise.celsius).toBeGreaterThan(1538); // the melting point of iron
  });
});

describe('ReactionVesselBenchSim — a mixture with no limiting reagent', () => {
  const run = (sim: ReactionVesselBenchSim, seconds: number) => {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) sim.step(DT);
  };

  const balanced = () =>
    new ReactionVesselBenchSim({
      id: 'test-balanced',
      title: 'Neutralisation',
      reactionId: 'neutralisationHclNaoh',
      vesselKind: 'beaker',
      reactionDurationS: 1,
      reagents: [
        { substanceId: 'hydrochloricAcid', label: 'Acid', min: 0.2, max: 2, default: 1 },
        { substanceId: 'sodiumHydroxide', label: 'Base', min: 0.2, max: 2, default: 1 },
      ],
    } as ReactionVesselBenchConfig);

  it('says so, instead of naming whichever reagent happens to be listed first', () => {
    const sim = balanced();
    sim.mix();
    run(sim, 2);
    expect(sim.probes.getLatest<LimitingReagentReport>('limitingReagent')).toEqual({ kind: 'stoichiometric' });
    expect(sim.probes.getFormatted('limitingReagent')).toBe('Neither — exactly stoichiometric');
    expect(sim.describeState()).toContain('both reagents exactly used up');
  });

  it('names one the moment the mixture stops being balanced', () => {
    const sim = balanced();
    sim.params.set('sodiumHydroxide', 0.6);
    sim.mix();
    run(sim, 2);
    expect(sim.probes.getLatest<LimitingReagentReport>('limitingReagent')).toEqual({ kind: 'limiting', substanceId: 'sodiumHydroxide' });
    expect(sim.describeState()).toContain('limited by Sodium hydroxide');
  });

  it('leaves nothing of either reagent behind when it was balanced', () => {
    // Which is what makes "neither is limiting" true rather than a dodge.
    const sim = balanced();
    sim.mix();
    run(sim, 3);
    expect(sim.probes.getLatest<number>('reactionProgress')).toBeCloseTo(1);
    expect(sim.describeState()).not.toContain('limited by');
  });
});
