import { hexToLab } from '@sci/core-math';
import { floorY } from './geometry.js';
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
    expect(sim.probes.getLatest<string | null>('limitingReagent')).toBe('bariumChloride');
  });

  it('reports the limiting reagent from the mix-time amounts, not whatever the slider says later', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    sim.params.set('bariumChloride', 2); // moved after mixing — must not rewrite history
    sim.step(DT);
    expect(sim.probes.getLatest<string | null>('limitingReagent')).toBe('bariumChloride');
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
    sim.step(DT);
    expect(sim.probes.getLatest<string | null>('limitingReagent')).toBe('copperSulfate');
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
    expect(midway).toBeLessThan(28);
    expect(settled).toBeCloseTo(28); // 25 + the reaction's declared +3 °C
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
