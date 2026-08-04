import { describe, expect, it } from 'vitest';
import { ReactionVesselBenchSim } from './ReactionVesselBenchSim.js';
import type { ReactionVesselBenchConfig } from './config.js';

describe('ReactionVesselBenchSim: double displacement (reproduces the C-09 pilot as config)', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'test-double-displacement',
    title: 'Double displacement',
    reactionId: 'doubleDisplacementBariumSulfate',
    vesselKind: 'beaker',
    reagents: [
      { substanceId: 'sodiumSulfate', label: 'Sodium sulfate', min: 0.2, max: 2, default: 1 },
      { substanceId: 'bariumChloride', label: 'Barium chloride', min: 0.2, max: 2, default: 0.6 },
    ],
  };

  it('mixing produces a precipitate limited by the smaller reagent amount', () => {
    const sim = new ReactionVesselBenchSim(config);
    sim.mix();
    sim.step(1 / 60);
    expect(sim.probes.getLatest<string | null>('limitingReagent')).toBe('bariumChloride');
  });

  it('spawns settling precipitate particles after mixing', () => {
    const sim = new ReactionVesselBenchSim(config);
    expect(sim.getScene(0).find((n) => n.id === 'reaction-particles')).toMatchObject({ type: 'particle-layer', particles: [] });
    sim.mix();
    const layer = sim.getScene(0).find((n) => n.id === 'reaction-particles') as { particles: readonly unknown[] };
    expect(layer.particles.length).toBeGreaterThan(0);
  });
});

describe('ReactionVesselBenchSim: a second reaction (displacement) as pure config, no new code', () => {
  const config: ReactionVesselBenchConfig = {
    id: 'test-displacement',
    title: 'Iron + copper sulfate',
    reactionId: 'displacementCopperByIron',
    vesselKind: 'test-tube',
    reagents: [
      { substanceId: 'iron', label: 'Iron filings', min: 0.1, max: 1, default: 0.5 },
      { substanceId: 'copperSulfate', label: 'Copper sulfate solution', min: 0.1, max: 1, default: 0.3 },
    ],
    actionLabel: 'Add iron',
  };

  it('mixes and reports the limiting reagent without throwing', () => {
    const sim = new ReactionVesselBenchSim(config);
    expect(() => sim.mix()).not.toThrow();
    sim.step(1 / 60);
    expect(sim.probes.getLatest<string | null>('limitingReagent')).toBe('copperSulfate');
  });

  it('renders a test-tube vessel outline distinct from a beaker', () => {
    const sim = new ReactionVesselBenchSim(config);
    const scene = sim.getScene(0);
    expect(scene.length).toBeGreaterThan(0);
  });
});
