import type { Prng } from '@sci/core-math';
import { describe, expect, it } from 'vitest';
import type { ParamSchema } from '../params/types.js';
import type { SceneNode } from '../scene/types.js';
import { SimulationEngine } from './SimulationEngine.js';

const SCHEMA = {
  amount: { kind: 'number', label: 'Amount', min: 0, max: 1, step: 0.1, default: 0.5 },
} satisfies ParamSchema;

/**
 * Stands in for any real simulation that hands `this.rng` to a subsystem at
 * construction time (`ParticleSystem` is the live example) and never looks it
 * up again.
 */
class CapturingSim extends SimulationEngine<typeof SCHEMA, { draws: number[] }> {
  /** Captured once, exactly as a ParticleSystem captures it. */
  readonly captured: Prng;
  readonly draws: number[] = [];

  constructor(seed: number | string = 'fixed') {
    super({ schema: SCHEMA, seed });
    this.captured = this.rng;
  }

  protected onStep(): void {
    this.draws.push(this.captured.next());
  }

  protected getState(): { draws: number[] } {
    return { draws: this.draws };
  }

  getScene(): readonly SceneNode[] {
    return [];
  }

  override reset(seed?: number | string): void {
    super.reset(seed);
    this.draws.length = 0;
  }
}

describe('SimulationEngine.reset — rng identity (PLAN.md §4.2 determinism contract)', () => {
  it('re-seeds the generator in place rather than replacing the instance', () => {
    const sim = new CapturingSim();
    const before = sim.captured;
    sim.step(1 / 60);
    sim.reset();
    // Replacing the instance is what broke this: a subsystem holding the old
    // reference would go on drawing from the un-reset stream.
    expect(sim.captured).toBe(before);
  });

  it('replays an identical stream through a captured reference after reset', () => {
    const sim = new CapturingSim();
    for (let i = 0; i < 20; i++) sim.step(1 / 60);
    const first = [...sim.draws];

    sim.reset();
    for (let i = 0; i < 20; i++) sim.step(1 / 60);

    expect(sim.draws).toEqual(first);
  });

  it('matches a freshly constructed sim of the same seed', () => {
    const used = new CapturingSim('shared-seed');
    for (let i = 0; i < 10; i++) used.step(1 / 60);
    used.reset();
    for (let i = 0; i < 10; i++) used.step(1 / 60);

    const fresh = new CapturingSim('shared-seed');
    for (let i = 0; i < 10; i++) fresh.step(1 / 60);

    expect(used.draws).toEqual(fresh.draws);
  });

  it('honours an explicit seed override on reset', () => {
    const sim = new CapturingSim('seed-a');
    for (let i = 0; i < 5; i++) sim.step(1 / 60);
    const original = [...sim.draws];

    sim.reset('seed-b');
    for (let i = 0; i < 5; i++) sim.step(1 / 60);

    expect(sim.draws).not.toEqual(original);
  });

  it('clears elapsed time and step count', () => {
    const sim = new CapturingSim();
    for (let i = 0; i < 7; i++) sim.step(1 / 60);
    expect(sim.stepIndex).toBe(7);

    sim.reset();
    expect(sim.stepIndex).toBe(0);
    expect(sim.simulationTime).toBe(0);
  });
});
