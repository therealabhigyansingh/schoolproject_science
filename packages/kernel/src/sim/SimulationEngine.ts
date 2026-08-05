import { type Prng, createPrng } from '@sci/core-math';
import { AnchorRegistry } from '../anchors/AnchorRegistry.js';
import { ParamController } from '../params/ParamController.js';
import type { ParamSchema, ParamValues } from '../params/types.js';
import { ProbeRegistry } from '../probes/Probe.js';
import type { SceneNode } from '../scene/types.js';

export interface SimulationEngineConfig<S extends ParamSchema> {
  readonly schema: S;
  readonly seed?: number | string;
  readonly initialParams?: Partial<ParamValues<S>>;
}

/**
 * Base contract every simulation implements (PLAN.md §2, §4). Concrete
 * subclasses hold plain-object/typed-array state OUTSIDE React, advance it
 * deterministically in `step()`, and describe what to draw in `getScene()`.
 * Nothing here touches the DOM, and nothing here is React — see
 * `packages/kernel/src/react` for the adapter that drives this from a
 * browser rAF loop.
 *
 * The generic `TState` is the simulation's own plain-data snapshot type,
 * used by `ProbeRegistry<TState>` so probes can read it without depending on
 * the class internals.
 */
export abstract class SimulationEngine<S extends ParamSchema, TState = unknown> {
  readonly params: ParamController<S>;
  readonly anchors = new AnchorRegistry();
  readonly probes: ProbeRegistry<TState>;
  /**
   * `readonly` on purpose: subsystems (particle systems, behaviours) capture
   * this generator by reference at construction. If `reset()` swapped in a new
   * Prng instead of re-seeding this one, every such holder would keep drawing
   * from the old stream and a re-run would silently diverge. The compiler now
   * enforces that the identity never changes — see `Prng.reseed`.
   */
  protected readonly rng: Prng;
  protected readonly seed: number | string;
  private elapsed = 0;
  private stepCount = 0;

  constructor(config: SimulationEngineConfig<S>) {
    this.seed = config.seed ?? 1;
    this.rng = createPrng(this.seed);
    this.params = new ParamController(config.schema, config.initialParams);
    this.probes = new ProbeRegistry<TState>();
  }

  get simulationTime(): number {
    return this.elapsed;
  }

  get stepIndex(): number {
    return this.stepCount;
  }

  /**
   * Advances simulation state by exactly `dt` seconds of sim time. Must be
   * pure with respect to wall-clock time — the only permitted sources of
   * "randomness" or "time" are `this.rng` and `this.elapsed`/`dt`
   * (PLAN.md §4.2 determinism contract).
   */
  protected abstract onStep(dt: number): void;

  /** Produces this frame's scene graph. `alpha` in [0,1) interpolates between the previous and current step. */
  abstract getScene(alpha: number): readonly SceneNode[];

  /** Snapshots current engine state for probes to read. Override if probes need more than getScene exposes. */
  protected abstract getState(): TState;

  step(dt: number): void {
    this.onStep(dt);
    this.elapsed += dt;
    this.stepCount += 1;
    this.probes.sampleAll(this.getState(), this.elapsed);
  }

  /** Re-seeds and clears elapsed/step counters. Subclasses should override to also reset their own state, calling super.reset() first. */
  reset(seed: number | string = this.seed): void {
    // In place, not a replacement instance — see the `rng` field comment.
    this.rng.reseed(seed);
    this.elapsed = 0;
    this.stepCount = 0;
    this.probes.clearHistory();
  }

  /** A human-readable description of current state, for screen readers and the assessment layer (PLAN.md §11.7). */
  describeState(): string {
    return '';
  }
}
