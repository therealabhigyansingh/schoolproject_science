/**
 * A scrubbable, steppable clock (PLAN.md §4.7). Every T2/T3 simulation
 * drives its animation by sampling `timeline.currentTime`, never by running
 * its own ad-hoc tween — that is what makes "story mode" (an overlay
 * annotation track keyed to timeline steps) pure data rather than bespoke
 * per-simulation sequencing code, and what keeps play/pause/step/scrub
 * working identically everywhere.
 */
export interface TimelineStep {
  readonly id: string;
  readonly time: number;
  readonly label: string;
}

type TimelineListener = (time: number) => void;

export interface TimelineOptions {
  /** Seconds. `Infinity` for an unbounded/looping process like a heartbeat. */
  duration: number;
  loop?: boolean;
  steps?: readonly TimelineStep[];
}

export class Timeline {
  readonly duration: number;
  readonly loop: boolean;
  readonly steps: readonly TimelineStep[];

  private time = 0;
  private playing = false;
  private rate = 1;
  private readonly listeners = new Set<TimelineListener>();

  constructor(options: TimelineOptions) {
    this.duration = options.duration;
    this.loop = options.loop ?? false;
    this.steps = [...(options.steps ?? [])].sort((a, b) => a.time - b.time);
  }

  get currentTime(): number {
    return this.time;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get playbackRate(): number {
    return this.rate;
  }

  /** Fraction complete in [0, 1]; 0 for an unbounded (Infinity-duration) timeline. */
  get progress(): number {
    if (!Number.isFinite(this.duration) || this.duration <= 0) return 0;
    return Math.min(1, this.time / this.duration);
  }

  play(): void {
    this.playing = true;
  }

  pause(): void {
    this.playing = false;
  }

  toggle(): void {
    this.playing = !this.playing;
  }

  setRate(rate: number): void {
    this.rate = rate;
  }

  /** Advances by `dt` seconds of simulation time. No-op while paused. Call once per fixed step. */
  advance(dt: number): void {
    if (!this.playing) return;
    this.seek(this.time + dt * this.rate);
  }

  seek(time: number): void {
    let next = time;
    if (Number.isFinite(this.duration) && this.duration > 0) {
      if (this.loop) {
        next = ((next % this.duration) + this.duration) % this.duration;
      } else {
        next = Math.min(this.duration, Math.max(0, next));
        if (next >= this.duration) this.playing = false;
      }
    } else {
      next = Math.max(0, next);
    }
    this.time = next;
    this.notify();
  }

  stepForward(): void {
    const next = this.steps.find((s) => s.time > this.time + 1e-9);
    this.seek(next ? next.time : this.duration);
  }

  stepBackward(): void {
    const reversed = [...this.steps].reverse();
    const prev = reversed.find((s) => s.time < this.time - 1e-9);
    this.seek(prev ? prev.time : 0);
  }

  goToStep(id: string): void {
    const step = this.steps.find((s) => s.id === id);
    if (step) this.seek(step.time);
  }

  /** The most recent step at or before the current time, i.e. "which annotation state are we in". */
  get activeStep(): TimelineStep | undefined {
    let active: TimelineStep | undefined;
    for (const step of this.steps) {
      if (step.time <= this.time + 1e-9) active = step;
      else break;
    }
    return active;
  }

  subscribe(listener: TimelineListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) listener(this.time);
  }
}
