import { type Vec2, perp, scale, sub, vec2 } from '@sci/core-math';

/**
 * `d` string builders for the arrow path kinds implemented in v1: straight,
 * arc (quadratic bezier), and elbow (orthogonal connector). PLAN.md §5.4
 * also lists along-path/circular-flow/dimension-line/curly-brace/bracket —
 * deliberately deferred past Phase 0 (no current simulation needs them yet)
 * rather than shipped half-working; add alongside the first sim that does.
 */

export function straightPath(a: Vec2, b: Vec2): string {
  return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
}

/** Quadratic bezier bowed perpendicular to the a→b segment by `bend` (signed fraction of segment length). */
export function arcPath(a: Vec2, b: Vec2, bend = 0.25): string {
  const mid = vec2((a.x + b.x) / 2, (a.y + b.y) / 2);
  const dir = sub(b, a);
  const normal = perp(dir);
  const len = Math.hypot(normal.x, normal.y) || 1;
  const offset = scale(normal, (bend * Math.hypot(dir.x, dir.y)) / len);
  const control = vec2(mid.x + offset.x, mid.y + offset.y);
  return `M ${a.x} ${a.y} Q ${control.x} ${control.y} ${b.x} ${b.y}`;
}

export interface ElbowOptions {
  /** Where the horizontal-to-vertical bend happens, as a fraction of the way from a to b. 0.5 = midpoint. */
  midRatio?: number;
  /** 'h' bends horizontal-then-vertical first; 'v' bends vertical-then-horizontal first. */
  orientation?: 'h' | 'v';
}

export function elbowPath(a: Vec2, b: Vec2, options: ElbowOptions = {}): string {
  const midRatio = options.midRatio ?? 0.5;
  const orientation = options.orientation ?? 'h';
  if (orientation === 'h') {
    const midX = a.x + (b.x - a.x) * midRatio;
    return `M ${a.x} ${a.y} L ${midX} ${a.y} L ${midX} ${b.y} L ${b.x} ${b.y}`;
  }
  const midY = a.y + (b.y - a.y) * midRatio;
  return `M ${a.x} ${a.y} L ${a.x} ${midY} L ${b.x} ${midY} L ${b.x} ${b.y}`;
}

export function pathFor(kind: 'straight' | 'arc' | 'elbow', a: Vec2, b: Vec2, bend?: number): string {
  if (kind === 'arc') return arcPath(a, b, bend ?? 0.25);
  if (kind === 'elbow') return elbowPath(a, b);
  return straightPath(a, b);
}
