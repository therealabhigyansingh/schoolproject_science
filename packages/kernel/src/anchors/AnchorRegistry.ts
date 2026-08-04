import type { Vec2 } from '@sci/core-math';

/**
 * A named, live point in a simulation's coordinate space (PLAN.md §4.6),
 * e.g. `heart.leftAtrium.centroid` or `lens.opticalCentre`. Every render
 * tick, the simulation republishes the anchors relevant to its current
 * state; `engine-annotate` reads them to keep arrows and labels attached to
 * moving parts without any awareness of simulation logic. This is the single
 * mechanism that decouples annotation from simulation code, and the reason
 * a T3 annotated figure can be promoted to a T1 simulation without redrawing
 * any arrows — only the anchor positions start moving.
 */
export interface Anchor {
  readonly position: Vec2;
  /** Degrees; optional, used by annotation markers that should follow orientation (e.g. a flow arrow on a rotating part). */
  readonly rotation?: number;
}

type AnchorListener = (anchors: ReadonlyMap<string, Anchor>) => void;

export class AnchorRegistry {
  private anchors = new Map<string, Anchor>();
  private readonly listeners = new Set<AnchorListener>();

  /** Replaces the full anchor set for this frame. Called once per render tick by the simulation. */
  publishAll(entries: Record<string, Anchor>): void {
    this.anchors = new Map(Object.entries(entries));
    this.notify();
  }

  publish(name: string, anchor: Anchor): void {
    this.anchors.set(name, anchor);
    this.notify();
  }

  get(name: string): Anchor | undefined {
    return this.anchors.get(name);
  }

  getAll(): ReadonlyMap<string, Anchor> {
    return this.anchors;
  }

  has(name: string): boolean {
    return this.anchors.has(name);
  }

  subscribe(listener: AnchorListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) listener(this.anchors);
  }
}
