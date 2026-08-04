/**
 * Force-based label auto-layout (PLAN.md §5.4): labels spring toward their
 * preferred position near an anchor, and repel each other when their boxes
 * overlap, so two labels never sit on top of each other or the diagram. This
 * is a small deterministic numeric relaxation — same input boxes (same
 * order, same starting positions) always produce the same output, which
 * matters for the golden-state determinism contract (PLAN.md §4.2) since
 * label positions are part of a simulation's rendered scene.
 */

export interface LabelBox {
  readonly id: string;
  /** Preferred top-left position (before relaxation), and box size. */
  x: number;
  y: number;
  readonly width: number;
  readonly height: number;
  /** The point this label is anchored near — the spring's rest target. */
  readonly targetX: number;
  readonly targetY: number;
}

export interface RelaxLayoutOptions {
  readonly iterations?: number;
  readonly springStrength?: number;
  readonly repulsionStrength?: number;
  readonly padding?: number;
}

const DEFAULTS: Required<RelaxLayoutOptions> = {
  iterations: 60,
  springStrength: 0.12,
  repulsionStrength: 0.5,
  padding: 4,
};

/** Returns NEW boxes with relaxed `x`/`y`; does not mutate the input. */
export function relaxLabelLayout(boxes: readonly LabelBox[], options: RelaxLayoutOptions = {}): LabelBox[] {
  const { iterations, springStrength, repulsionStrength, padding } = { ...DEFAULTS, ...options };
  const state = boxes.map((b) => ({ ...b }));

  for (let iter = 0; iter < iterations; iter++) {
    const forces = state.map(() => ({ fx: 0, fy: 0 }));

    // Spring toward the preferred (target) position.
    for (let i = 0; i < state.length; i++) {
      const box = state[i] as (typeof state)[number];
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      const targetCx = box.targetX;
      const targetCy = box.targetY - box.height; // labels sit above their target by default
      const force = forces[i] as { fx: number; fy: number };
      force.fx += (targetCx - cx) * springStrength;
      force.fy += (targetCy - cy) * springStrength;
    }

    // Pairwise AABB repulsion.
    for (let i = 0; i < state.length; i++) {
      for (let j = i + 1; j < state.length; j++) {
        const a = state[i] as (typeof state)[number];
        const b = state[j] as (typeof state)[number];
        const overlapX = Math.min(a.x + a.width + padding, b.x + b.width + padding) - Math.max(a.x - padding, b.x - padding);
        const overlapY = Math.min(a.y + a.height + padding, b.y + b.height + padding) - Math.max(a.y - padding, b.y - padding);
        if (overlapX <= 0 || overlapY <= 0) continue;

        const acx = a.x + a.width / 2;
        const acy = a.y + a.height / 2;
        const bcx = b.x + b.width / 2;
        const bcy = b.y + b.height / 2;
        let dx = bcx - acx;
        let dy = bcy - acy;
        const dist = Math.hypot(dx, dy);
        if (dist < 1e-6) {
          // Perfectly coincident boxes have no separation direction to push
          // along — pick a deterministic one from the pair's indices so two
          // identical starting labels still resolve apart instead of
          // fighting to a zero-force standstill.
          const angle = ((i * 37 + j * 17) % 360) * (Math.PI / 180);
          dx = Math.cos(angle);
          dy = Math.sin(angle);
        } else {
          dx /= dist;
          dy /= dist;
        }

        const push = Math.min(overlapX, overlapY) * repulsionStrength;
        const fa = forces[i] as { fx: number; fy: number };
        const fb = forces[j] as { fx: number; fy: number };
        fa.fx -= dx * push;
        fa.fy -= dy * push;
        fb.fx += dx * push;
        fb.fy += dy * push;
      }
    }

    for (let i = 0; i < state.length; i++) {
      const box = state[i] as (typeof state)[number];
      const force = forces[i] as { fx: number; fy: number };
      box.x += force.fx;
      box.y += force.fy;
    }
  }

  return state;
}
