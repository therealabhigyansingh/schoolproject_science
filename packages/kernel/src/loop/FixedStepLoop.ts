/**
 * Fixed-timestep accumulator loop (PLAN.md §4.1).
 *
 * `step(dt)` is always called with the SAME constant `dt` — never a wall-clock
 * frame delta — which is what makes the simulation deterministic regardless
 * of the device's actual frame rate. Rendering happens at whatever cadence
 * the driver calls `tick()`, interpolated between the two most recent
 * simulation states using the leftover fractional accumulator (`alpha`).
 *
 * This class has no dependency on `requestAnimationFrame`, the DOM, or
 * wall-clock time — the caller supplies elapsed time explicitly, which is
 * what makes it unit-testable and safe to drive from a test harness at an
 * artificial rate. A `RafDriver` (see raf-driver.ts) supplies real time in
 * the browser.
 */

export interface FixedStepLoopOptions {
  /** Simulation steps per second. PLAN.md default: 120. */
  simHz?: number;
  /** Upper bound on steps executed per `tick()` call, to avoid a "spiral of
   * death" after a long tab-hidden pause — extra time is simply dropped. */
  maxStepsPerTick?: number;
  onStep: (dt: number, stepIndex: number) => void;
}

export class FixedStepLoop {
  readonly dt: number;
  private accumulator = 0;
  private stepIndex = 0;
  private readonly maxStepsPerTick: number;
  private readonly onStep: (dt: number, stepIndex: number) => void;
  private running = false;

  constructor(options: FixedStepLoopOptions) {
    const simHz = options.simHz ?? 120;
    this.dt = 1 / simHz;
    this.maxStepsPerTick = options.maxStepsPerTick ?? 8;
    this.onStep = options.onStep;
  }

  get isRunning(): boolean {
    return this.running;
  }

  get currentStepIndex(): number {
    return this.stepIndex;
  }

  start(): void {
    this.running = true;
  }

  pause(): void {
    this.running = false;
  }

  /** Drops any buffered simulation time — call after a scrub/seek to avoid a catch-up burst. */
  clearAccumulator(): void {
    this.accumulator = 0;
  }

  /**
   * Advances the simulation by `elapsedSeconds` of wall/driver time.
   * Returns the render interpolation factor `alpha` in [0, 1): the fraction
   * of one more `dt` that has accumulated but not yet been simulated.
   */
  tick(elapsedSeconds: number): number {
    if (!this.running) return 0;

    this.accumulator += elapsedSeconds;

    let stepsThisTick = 0;
    while (this.accumulator >= this.dt) {
      this.onStep(this.dt, this.stepIndex);
      this.stepIndex += 1;
      this.accumulator -= this.dt;
      stepsThisTick += 1;
      if (stepsThisTick >= this.maxStepsPerTick) {
        this.accumulator = 0;
        break;
      }
    }

    return this.accumulator / this.dt;
  }

  /** Runs exactly N fixed steps synchronously, ignoring wall time. For tests and golden-state hashing. */
  runSteps(count: number): void {
    for (let i = 0; i < count; i++) {
      this.onStep(this.dt, this.stepIndex);
      this.stepIndex += 1;
    }
  }

  reset(): void {
    this.accumulator = 0;
    this.stepIndex = 0;
  }
}
