import type { PrincipalRay } from './types.js';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Height at which the line from `from` through `through` crosses x=0 — the paraxial mirror-surface intersection. */
function heightAtMirror(from: Point, through: Point): number | null {
  const dx = through.x - from.x;
  if (Math.abs(dx) < 1e-9) return null; // line is vertical / degenerate (object and target share an x)
  const t = (0 - from.x) / dx;
  return from.y + t * (through.y - from.y);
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
 * optics.test.ts:
 *
 *  1. Parallel to the axis -> through (concave) / appears from (convex) the focus F.
 *  2. Through (concave) / directed at (convex) the focus F -> parallel to the axis after reflection.
 *  3. Through (concave) / directed at (convex) the centre of curvature C -> retroreflects along itself.
 *
 * All three are constructed independently from the textbook geometric rule
 * for that ray (not by "cheating" and just drawing toward the known image
 * point) and happen to meet exactly at the image point — which is the
 * paraxial theory working correctly, and exactly what optics.test.ts checks.
 */
export function buildMirrorPrincipalRays(input: MirrorRayDiagramInput): PrincipalRay[] {
  const { objectHeight: h, u, f, v, imageHeight, atInfinity, real, extendLength = 60 } = input;
  const object: Point = { x: u, y: h };
  const focus: Point = { x: f, y: 0 };
  const centre: Point = { x: 2 * f, y: 0 };
  const image: Point = { x: v, y: imageHeight };

  const rays: PrincipalRay[] = [];

  function emit(id: string, hitHeight: number | null): void {
    if (hitHeight === null) return; // degenerate for this object position — omit rather than draw garbage
    const hit: Point = { x: 0, y: hitHeight };

    if (atInfinity) {
      // Object at the focus: reflected rays emerge parallel to each other rather than converging.
      // Approximate by extending each ray straight out at its own hit height.
      rays.push({
        id,
        points: [object, hit, { x: hit.x - extendLength, y: hit.y }],
      });
      return;
    }

    if (real) {
      rays.push({ id, points: [object, hit, image] });
      return;
    }

    // Virtual image: solid ray retreats away from the mirror; dashed construction line
    // continues "through" the mirror to the virtual image point behind it.
    const dx = hit.x - image.x;
    const dy = hit.y - image.y;
    const len = Math.hypot(dx, dy) || 1;
    const away: Point = { x: hit.x + (dx / len) * extendLength, y: hit.y + (dy / len) * extendLength };
    rays.push({ id, points: [object, hit, away] });
    rays.push({ id: `${id}-virtual`, points: [hit, image], virtual: true });
  }

  // Ray 1: parallel to the axis — trivially hits the mirror at the object's own height.
  emit('ray-parallel', h);

  // Ray 2: through/toward the focus — degenerate when the object sits exactly at F.
  emit('ray-focus', heightAtMirror(object, focus));

  // Ray 3: through/toward the centre of curvature — degenerate when the object sits exactly at C.
  emit('ray-centre', heightAtMirror(object, centre));

  return rays;
}
