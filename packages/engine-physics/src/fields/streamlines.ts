import { type Vec2, vec2 } from '@sci/core-math';
import { type FieldElement, fieldAt, insideSource } from './sources.js';

export interface Bounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface TraceOptions {
  readonly bounds: Bounds;
  /** Arc length per integration step, in view units. */
  readonly stepLength?: number;
  readonly maxSteps?: number;
  /** Follow the field backwards instead of forwards. */
  readonly reverse?: boolean;
}

const DEFAULT_STEP = 4;
const DEFAULT_MAX_STEPS = 400;
/** How close the head must come to the seed before a line counts as closed. */
const CLOSE_LOOP_EPSILON = 3;

function inBounds(p: Vec2, b: Bounds): boolean {
  return p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY;
}

/** Unit vector along the field at `p`, or null where the field vanishes. */
function direction(elements: readonly FieldElement[], p: Vec2, sign: number): Vec2 | null {
  const b = fieldAt(elements, p);
  const magnitude = Math.hypot(b.x, b.y);
  if (!Number.isFinite(magnitude) || magnitude < 1e-12) return null;
  return vec2((sign * b.x) / magnitude, (sign * b.y) / magnitude);
}

/**
 * Traces one field line from `seed` by walking along the field direction.
 *
 * Uses RK4 on the *normalised* field, so every step advances the same arc
 * length regardless of field strength. That matters for drawing: stepping by
 * the raw field would crawl far from the magnet and leap near it, which is
 * precisely backwards from where the curve needs resolution.
 *
 * Deterministic — no randomness, and the result depends only on the arguments.
 */
export function traceStreamline(elements: readonly FieldElement[], seed: Vec2, options: TraceOptions): Vec2[] {
  const step = options.stepLength ?? DEFAULT_STEP;
  const maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
  const sign = options.reverse ? -1 : 1;
  const points: Vec2[] = [];

  let current = seed;
  if (insideSource(elements, current) || !inBounds(current, options.bounds)) return points;
  points.push(current);

  for (let i = 0; i < maxSteps; i++) {
    const k1 = direction(elements, current, sign);
    if (!k1) break;
    const k2 = direction(elements, vec2(current.x + (k1.x * step) / 2, current.y + (k1.y * step) / 2), sign);
    if (!k2) break;
    const k3 = direction(elements, vec2(current.x + (k2.x * step) / 2, current.y + (k2.y * step) / 2), sign);
    if (!k3) break;
    const k4 = direction(elements, vec2(current.x + k3.x * step, current.y + k3.y * step), sign);
    if (!k4) break;

    const next = vec2(
      current.x + ((k1.x + 2 * k2.x + 2 * k3.x + k4.x) / 6) * step,
      current.y + ((k1.y + 2 * k2.y + 2 * k3.y + k4.y) / 6) * step,
    );

    if (!Number.isFinite(next.x) || !Number.isFinite(next.y)) break;
    if (!inBounds(next, options.bounds)) {
      points.push(next);
      break;
    }
    if (insideSource(elements, next)) break;

    points.push(next);
    current = next;

    // A wire's field lines are closed circles; without this they would retrace
    // themselves for the whole step budget.
    if (i > 8 && Math.hypot(next.x - seed.x, next.y - seed.y) < CLOSE_LOOP_EPSILON) {
      points.push(seed);
      break;
    }
  }

  return points;
}

/**
 * Traces both ways from a seed and joins the halves, so a seed placed
 * mid-line yields the whole line rather than half of it.
 */
export function traceFieldLine(elements: readonly FieldElement[], seed: Vec2, options: TraceOptions): Vec2[] {
  const forward = traceStreamline(elements, seed, options);
  const backward = traceStreamline(elements, seed, { ...options, reverse: true });
  if (backward.length <= 1) return forward;
  // Drop the shared seed from one half, and reverse the backward half so the
  // joined polyline runs continuously in the field direction.
  return [...backward.slice(1).reverse(), ...forward];
}

/** Field magnitude at a point — used to fade lines where the field is weak. */
export function fieldMagnitude(elements: readonly FieldElement[], p: Vec2): number {
  const b = fieldAt(elements, p);
  return Math.hypot(b.x, b.y);
}

/**
 * Direction a compass needle would settle in, in degrees clockwise from +x
 * (SVG convention, y down). Returns null where the field vanishes — a real
 * compass at a neutral point genuinely has no preferred direction.
 */
export function compassAngleDeg(elements: readonly FieldElement[], p: Vec2): number | null {
  const b = fieldAt(elements, p);
  if (Math.hypot(b.x, b.y) < 1e-9) return null;
  return (Math.atan2(b.y, b.x) * 180) / Math.PI;
}
