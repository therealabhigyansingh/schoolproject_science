import { describe, expect, it } from 'vitest';
import { FixedStepLoop } from './FixedStepLoop.js';

describe('FixedStepLoop', () => {
  it('always calls onStep with the same constant dt, never a wall-clock delta', () => {
    const dts: number[] = [];
    const loop = new FixedStepLoop({ simHz: 120, onStep: (dt) => dts.push(dt) });
    loop.start();

    // Irregular, "jittery" wall-clock deltas — as a real rAF driver would supply.
    loop.tick(0.0083);
    loop.tick(0.0301);
    loop.tick(0.0011);
    loop.tick(0.02);

    expect(dts.length).toBeGreaterThan(0);
    for (const dt of dts) {
      expect(dt).toBeCloseTo(1 / 120, 10);
    }
  });

  it('produces the same number of steps for the same total elapsed time, regardless of how evenly it is chunked', () => {
    const totalSeconds = 1.0;

    const countA = runChunked(totalSeconds, [totalSeconds]); // one big tick
    const countB = runChunked(totalSeconds, Array(20).fill(totalSeconds / 20)); // 20 even small ticks

    expect(countA).toBe(countB);
  });

  it('produces the same step count within one step of tolerance for irregular chunking', () => {
    // Deliberately not an exact multiple of dt, and summed out of order, so
    // this exercises real floating-point accumulation error rather than an
    // exact step-boundary coincidence (which would make the test fragile
    // for the wrong reason).
    const totalSeconds = 1.0;
    const countA = runChunked(totalSeconds, [totalSeconds]);
    const countC = runChunked(totalSeconds, [0.131, 0.372, 0.113, 0.291, 0.093]);

    expect(Math.abs(countA - countC)).toBeLessThanOrEqual(1);
  });

  it('runSteps advances exactly N steps synchronously, ignoring wall time', () => {
    let steps = 0;
    const loop = new FixedStepLoop({ simHz: 60, onStep: () => steps++ });
    loop.runSteps(37);
    expect(steps).toBe(37);
    expect(loop.currentStepIndex).toBe(37);
  });

  it('caps steps-per-tick to avoid a spiral of death after a long pause', () => {
    let steps = 0;
    const loop = new FixedStepLoop({ simHz: 120, maxStepsPerTick: 5, onStep: () => steps++ });
    loop.start();
    loop.tick(10); // 10 seconds of buffered time at 120Hz would be 1200 steps
    expect(steps).toBe(5);
  });

  it('golden-state determinism: identical seeded step sequences produce identical accumulated state', () => {
    function runSimulation(): number {
      let state = 0;
      const loop = new FixedStepLoop({
        simHz: 120,
        onStep: (dt, stepIndex) => {
          // A stand-in "simulation": deterministic function of dt and stepIndex only.
          state += Math.sin(stepIndex * 0.01) * dt;
        },
      });
      loop.runSteps(500);
      return state;
    }

    const a = runSimulation();
    const b = runSimulation();
    expect(a).toBe(b); // bit-identical, not just approximately equal
  });
});

function runChunked(totalSeconds: number, chunks: number[]): number {
  let steps = 0;
  // maxStepsPerTick raised well above what any chunk here needs, so this test
  // isolates "chunking doesn't change total steps" from the separate
  // spiral-of-death protection (covered by its own test below).
  const loop = new FixedStepLoop({ simHz: 120, maxStepsPerTick: 1000, onStep: () => steps++ });
  loop.start();
  let remaining = totalSeconds;
  for (const chunk of chunks) {
    loop.tick(chunk);
    remaining -= chunk;
  }
  void remaining;
  return steps;
}
