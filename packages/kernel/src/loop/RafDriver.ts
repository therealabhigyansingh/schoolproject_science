import { FixedStepLoop } from './FixedStepLoop.js';

/**
 * Browser-only driver: converts `requestAnimationFrame` wall-clock deltas
 * into calls to `FixedStepLoop.tick()`. Kept separate from FixedStepLoop so
 * the loop itself stays testable outside a DOM/rAF environment.
 */
export class RafDriver {
  private rafHandle: number | null = null;
  private lastTimestamp: number | null = null;
  private readonly loop: FixedStepLoop;
  private readonly onRender: (alpha: number) => void;
  /** Caps the elapsed-time delta fed into the loop after e.g. a backgrounded tab. */
  private readonly maxFrameSeconds: number;

  constructor(loop: FixedStepLoop, onRender: (alpha: number) => void, maxFrameSeconds = 0.25) {
    this.loop = loop;
    this.onRender = onRender;
    this.maxFrameSeconds = maxFrameSeconds;
  }

  private frame = (timestamp: number): void => {
    if (this.lastTimestamp === null) {
      this.lastTimestamp = timestamp;
    }
    const elapsedSeconds = Math.min((timestamp - this.lastTimestamp) / 1000, this.maxFrameSeconds);
    this.lastTimestamp = timestamp;

    const alpha = this.loop.tick(elapsedSeconds);
    this.onRender(alpha);

    this.rafHandle = requestAnimationFrame(this.frame);
  };

  start(): void {
    if (this.rafHandle !== null) return;
    this.lastTimestamp = null;
    this.loop.start();
    this.rafHandle = requestAnimationFrame(this.frame);
  }

  stop(): void {
    if (this.rafHandle !== null) {
      cancelAnimationFrame(this.rafHandle);
      this.rafHandle = null;
    }
    this.loop.pause();
  }
}
