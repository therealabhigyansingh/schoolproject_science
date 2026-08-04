import type { PrincipalRay } from './types.js';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Height at which the line from `from` through `through` crosses x=0 — the paraxial element-plane intersection. Shared by mirror and lens ray construction. */
function heightAtPlane(from: Point, through: Point): number | null {
  const dx = through.x - from.x;
  if (Math.abs(dx) < 1e-9) return null; // line is vertical / degenerate (object and target share an x)
  const t = (0 - from.x) / dx;
  return from.y + t * (through.y - from.y);
}

interface ElementRayContext {
  readonly object: Point;
  readonly image: Point;
  readonly real: boolean;
  readonly atInfinity: boolean;
  readonly extendLength: number;
  /** Direction the ray continues in the degenerate object-at-focus case: -1 for a mirror (reflected light returns toward the object), +1 for a lens (transmitted light keeps going forward). */
  readonly atInfinityDirection: -1 | 1;
}

/**
 * Traces one principal ray from `object` to the element plane (x=0) at
 * `hitHeight`, then on to (or dashed-toward) `image`. This is the piece
 * shared by mirrors and lenses: given a per-ray-rule hit height, "does this
 * ray's continuation land on the image point directly (real) or only when
 * its backward extension is drawn dashed (virtual)" turns out to need no
 * mirror/lens-specific logic — `hit - image` already points the physically
 * correct way in both cases (verified for mirrors in rays.test.ts, and
 * analogous for lenses: light leaving a lens always continues forward, so a
 * virtual image, which sits behind the object side, is always on the
 * negative side of `hit - image`'s x-component, and vice-versa for a
 * mirror's backward-reflected light).
 */
function traceElementRay(id: string, hitHeight: number | null, ctx: ElementRayContext): PrincipalRay[] {
  if (hitHeight === null) return []; // degenerate for this object position — omit rather than draw garbage
  const { object, image, real, atInfinity, extendLength, atInfinityDirection } = ctx;
  const hit: Point = { x: 0, y: hitHeight };

  if (atInfinity) {
    // Object at the focus: rays emerge parallel to each other rather than converging/diverging.
    return [{ id, points: [object, hit, { x: hit.x + atInfinityDirection * extendLength, y: hit.y }] }];
  }

  if (real) {
    return [{ id, points: [object, hit, image] }];
  }

  // Virtual image: the solid ray continues physically past the element; a dashed
  // construction line extends the other way to the virtual image point.
  const dx = hit.x - image.x;
  const dy = hit.y - image.y;
  const len = Math.hypot(dx, dy) || 1;
  const away: Point = { x: hit.x + (dx / len) * extendLength, y: hit.y + (dy / len) * extendLength };
  return [
    { id, points: [object, hit, away] },
    { id: `${id}-virtual`, points: [hit, image], virtual: true },
  ];
}

export interface MirrorRayDiagramInput {
  readonly objectHeight: number;
  readonly u: number;
  readonly f: number;
  readonly v: number;
  readonly imageHeight: number;
  readonly atInfinity: boolean;
  readonly real: boolean;
  /** How far solid rays extend past the mirror for a virtual image, in scene units. */
  readonly extendLength?: number;
}

/**
 * Builds the three standard principal rays for a spherical mirror (PLAN.md
 * inventory P-02/P-03), verified against textbook worked examples in
 * mirror.test.ts / rays.test.ts:
 *
 *  1. Parallel to the axis -> through (concave) / appears from (convex) the focus F.
 *  2. Through (concave) / directed at (convex) the focus F -> parallel to the axis after reflection.
 *  3. Through (concave) / directed at (convex) the centre of curvature C -> retroreflects along itself.
 */
export function buildMirrorPrincipalRays(input: MirrorRayDiagramInput): PrincipalRay[] {
  const { objectHeight: h, u, f, v, imageHeight, atInfinity, real, extendLength = 60 } = input;
  const object: Point = { x: u, y: h };
  const focus: Point = { x: f, y: 0 };
  const centre: Point = { x: 2 * f, y: 0 };
  const image: Point = { x: v, y: imageHeight };
  const ctx: ElementRayContext = { object, image, real, atInfinity, extendLength, atInfinityDirection: -1 };

  return [
    ...traceElementRay('ray-parallel', h, ctx),
    ...traceElementRay('ray-focus', heightAtPlane(object, focus), ctx),
    ...traceElementRay('ray-centre', heightAtPlane(object, centre), ctx),
  ];
}

export interface LensRayDiagramInput {
  readonly objectHeight: number;
  readonly u: number;
  readonly f: number;
  readonly v: number;
  readonly imageHeight: number;
  readonly atInfinity: boolean;
  readonly real: boolean;
  readonly extendLength?: number;
}

/**
 * Builds the three standard principal rays for a thin lens:
 *
 *  1. Parallel to the axis -> refracts through (convex) / appears to diverge
 *     from (concave) the focus F. One focus point at x=f works for both lens
 *     types under the New Cartesian convention (f>0 convex, f<0 concave) —
 *     see convention.ts.
 *  2. Through the optical centre -> undeviated (hits the lens plane at y=0
 *     by construction, continues in a straight line).
 *  3. Directed at the OTHER focus, at x=-f -> emerges parallel to the axis.
 *
 * Verified against textbook worked examples and a randomised convergence
 * property in lens.test.ts / rays.test.ts, the same way as the mirror rays.
 */
export function buildLensPrincipalRays(input: LensRayDiagramInput): PrincipalRay[] {
  const { objectHeight: h, u, f, v, imageHeight, atInfinity, real, extendLength = 60 } = input;
  const object: Point = { x: u, y: h };
  // Note: ray-parallel's hit height is trivially `h` (a horizontal ray hits the
  // lens plane at the object's own height) — its "converges through/appears to
  // diverge from F" behaviour falls out of traceElementRay's hit->image
  // connection automatically, so unlike the mirror builder, no explicit `focus`
  // point is needed here. Only the far focus (for ray 3) is used directly.
  const farFocus: Point = { x: -f, y: 0 };
  const image: Point = { x: v, y: imageHeight };
  const ctx: ElementRayContext = { object, image, real, atInfinity, extendLength, atInfinityDirection: 1 };

  return [
    ...traceElementRay('ray-parallel', h, ctx),
    ...traceElementRay('ray-centre', 0, ctx),
    ...traceElementRay('ray-far-focus', heightAtPlane(object, farFocus), ctx),
  ];
}
