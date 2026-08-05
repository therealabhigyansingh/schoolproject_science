import { type Vec2, normalize, vec2 } from '@sci/core-math';

/**
 * Refraction (NCERT Ch 9 §9.3, Ch 10 §10.3-10.4).
 *
 * One general tracer, not one per figure: a ray is pushed through a **convex
 * polygon** of given refractive index, refracting at each surface it crosses
 * and reflecting internally when Snell's law has no solution. A rectangle is
 * the glass slab of Activity 9.11, a triangle is the prism of Fig 10.4, and
 * running the same trace once per wavelength is dispersion. Writing a bespoke
 * "slab" and "prism" routine instead would duplicate the interesting part —
 * the surface interaction — in both.
 *
 * All angles are in radians and measured from the surface *normal*, which is
 * the convention the textbook states Snell's law in.
 */

/** Refractive indices used by the Class 10 syllabus (NCERT Table 9.3). */
export const REFRACTIVE_INDEX = {
  vacuum: 1,
  air: 1.0003,
  ice: 1.31,
  water: 1.33,
  alcohol: 1.36,
  kerosene: 1.44,
  fusedQuartz: 1.46,
  turpentine: 1.47,
  benzene: 1.50,
  crownGlass: 1.52,
  canadaBalsam: 1.53,
  rockSalt: 1.54,
  carbonDisulphide: 1.63,
  denseFlintGlass: 1.65,
  ruby: 1.71,
  sapphire: 1.77,
  diamond: 2.42,
};

/**
 * Snell's law solved for the refracted angle: n₁ sin θ₁ = n₂ sin θ₂.
 *
 * Returns `null` when there is no solution — light travelling into a rarer
 * medium beyond the critical angle. That is total internal reflection, and it
 * is a real physical outcome rather than an error, so callers must handle it.
 */
export function refractedAngle(incidenceRad: number, n1: number, n2: number): number | null {
  const sinTheta2 = (n1 * Math.sin(incidenceRad)) / n2;
  if (Math.abs(sinTheta2) > 1) return null;
  return Math.asin(sinTheta2);
}

/**
 * The critical angle for the n₁ → n₂ interface, or `null` when there isn't
 * one. A critical angle only exists going from denser to rarer: light entering
 * a denser medium bends towards the normal and can always get in.
 */
export function criticalAngle(n1: number, n2: number): number | null {
  if (n1 <= n2) return null;
  return Math.asin(n2 / n1);
}

/** Absolute refractive index from the speed of light in the medium. */
export function refractiveIndexFromSpeed(speedInMediumMPerS: number, speedInVacuumMPerS = 3e8): number {
  return speedInVacuumMPerS / speedInMediumMPerS;
}

/** Relative refractive index of medium 2 with respect to medium 1: n₂₁ = n₂/n₁. */
export function relativeRefractiveIndex(n1: number, n2: number): number {
  return n2 / n1;
}

/**
 * Cauchy's approximation, `n(λ) = A + B/λ²`, giving the wavelength dependence
 * that makes a prism disperse white light.
 *
 * The syllabus does not name Cauchy — it only states that different colours
 * bend by different amounts. The formula is here because a made-up per-colour
 * table would produce a spectrum whose *order* and relative spacing were
 * arbitrary, and the order (red deviates least, violet most) is the whole
 * point of the demonstration.
 */
export function cauchyIndex(wavelengthNm: number, a: number, b: number): number {
  const micrometres = wavelengthNm / 1000;
  return a + b / (micrometres * micrometres);
}

/** Visible-spectrum colours with their wavelengths, red through violet (NCERT Fig 10.5). */
export const SPECTRUM = [
  { name: 'red', wavelengthNm: 700, hex: '#e4342a' },
  { name: 'orange', wavelengthNm: 620, hex: '#ef7d1a' },
  { name: 'yellow', wavelengthNm: 580, hex: '#f2c31d' },
  { name: 'green', wavelengthNm: 530, hex: '#3fae5c' },
  { name: 'blue', wavelengthNm: 470, hex: '#2f6fd6' },
  { name: 'indigo', wavelengthNm: 445, hex: '#4b3fd6' },
  { name: 'violet', wavelengthNm: 410, hex: '#8b3fd6' },
] as const;

/**
 * Cauchy constants that put crown glass at n = 1.52 for yellow light while
 * spreading the spectrum widely enough to see from the back of a classroom.
 * `B` is exaggerated: real crown glass disperses by about 0.013 across the
 * visible range, which is a spectrum a few pixels wide on a projector.
 */
export const CROWN_GLASS_CAUCHY = { a: 1.489, b: 0.0106 } as const;

/**
 * The same for water, which is what a raindrop is made of. Water disperses
 * far less than glass — about 1.331 for red against 1.344 for violet — so `B`
 * is again exaggerated to keep the bands apart on a projector while `A` holds
 * the index at its real 1.33 for yellow light.
 */
export const WATER_CAUCHY = { a: 1.3175, b: 0.0043 } as const;

/** Refracts a direction vector at a surface. `normal` must be unit length. Null on total internal reflection. */
export function refractDirection(incident: Vec2, normal: Vec2, n1: number, n2: number): Vec2 | null {
  const ratio = n1 / n2;
  // Orient the normal against the incoming ray so the algebra is sign-stable
  // whichever face is being crossed.
  let cosIncidence = -(normal.x * incident.x + normal.y * incident.y);
  let nx = normal.x;
  let ny = normal.y;
  if (cosIncidence < 0) {
    cosIncidence = -cosIncidence;
    nx = -nx;
    ny = -ny;
  }
  const k = 1 - ratio * ratio * (1 - cosIncidence * cosIncidence);
  if (k < 0) return null; // total internal reflection
  const scale = ratio * cosIncidence - Math.sqrt(k);
  return normalize(vec2(ratio * incident.x + scale * nx, ratio * incident.y + scale * ny));
}

/** Mirror-reflects a direction about a surface normal. Used for the internally reflected ray. */
export function reflectDirection(incident: Vec2, normal: Vec2): Vec2 {
  const dot = incident.x * normal.x + incident.y * normal.y;
  return normalize(vec2(incident.x - 2 * dot * normal.x, incident.y - 2 * dot * normal.y));
}

export interface RefractiveBody {
  /** Convex polygon in stage coordinates, vertices in order around the outline. */
  readonly vertices: readonly Vec2[];
  readonly refractiveIndex: number;
  /** Index of the medium outside the body. Air unless stated. */
  readonly outsideIndex?: number;
}

export interface TracedRay {
  /** The path as a polyline, from the ray's origin to where it leaves the scene. */
  readonly points: readonly Vec2[];
  /** Direction after the ray finally leaves the body, or null if it never left. */
  readonly exitDirection: Vec2 | null;
  /** How many times the ray was totally internally reflected inside the body. */
  readonly internalReflections: number;
  /**
   * Angle between the emergent ray and the original incident ray. For a prism
   * this is the angle of deviation, the quantity Fig 10.3 plots.
   */
  readonly deviationRad: number;
  /**
   * Perpendicular offset between the emergent ray and the incident ray's own
   * line. For a parallel-sided slab this is the lateral shift of Activity 9.11
   * and the deviation is zero.
   */
  readonly lateralShift: number;
}

interface SurfaceHit {
  readonly point: Vec2;
  readonly normal: Vec2;
  readonly distance: number;
}

/** Outward unit normal of the edge from `a` to `b`, for a polygon wound anticlockwise on screen. */
function edgeNormal(a: Vec2, b: Vec2): Vec2 {
  return normalize(vec2(b.y - a.y, -(b.x - a.x)));
}

/** Nearest edge crossing strictly ahead of `origin`, or null if the ray misses. */
function nearestHit(origin: Vec2, direction: Vec2, vertices: readonly Vec2[]): SurfaceHit | null {
  let best: SurfaceHit | null = null;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i] as Vec2;
    const b = vertices[(i + 1) % vertices.length] as Vec2;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const denominator = direction.x * ey - direction.y * ex;
    if (Math.abs(denominator) < 1e-12) continue; // parallel to this edge

    const t = ((a.x - origin.x) * ey - (a.y - origin.y) * ex) / denominator;
    const u = ((a.x - origin.x) * direction.y - (a.y - origin.y) * direction.x) / denominator;
    // `1e-7` steps the ray off the surface it just left, so it cannot
    // immediately re-hit it through floating-point noise.
    if (t <= 1e-7 || u < -1e-9 || u > 1 + 1e-9) continue;

    if (!best || t < best.distance) {
      best = { point: vec2(origin.x + direction.x * t, origin.y + direction.y * t), normal: edgeNormal(a, b), distance: t };
    }
  }
  return best;
}

export interface RayTraceOptions {
  /** How far the ray runs before and after the body. */
  readonly rayLength?: number;
  /** Guard against a ray bouncing forever inside a body. */
  readonly maxInternalReflections?: number;
  /**
   * Follow the ray that reflects internally this many times before being
   * allowed to leave, even where Snell's law would let it out.
   *
   * This is not a fudge — it is the only way to trace a rainbow honestly. At
   * every internal surface some light refracts out and some reflects back;
   * which one you see depends on where you stand. Inside a spherical drop the
   * internal angle never reaches water's critical angle, so a tracer that only
   * reflects when refraction is impossible always lets the ray straight out of
   * the back and never produces a rainbow at all. Setting this to 1 follows
   * the partially reflected component instead — the ray that actually reaches
   * an observer's eye, and the one NCERT §10.5 describes as being "reflected
   * internally" before leaving.
   */
  readonly internalReflectionsBeforeExit?: number;
}

/**
 * Traces a ray from `origin` along `direction` through `body`.
 *
 * The ray refracts in at the first surface, then repeatedly finds the next
 * surface from inside: refracting out when Snell's law allows it, and
 * reflecting internally when it does not. That single loop produces the glass
 * slab's lateral shift, the prism's deviation and a raindrop's internal
 * bounce without any of them being special-cased.
 */
export function traceRayThroughBody(origin: Vec2, direction: Vec2, body: RefractiveBody, options: RayTraceOptions = {}): TracedRay {
  const rayLength = options.rayLength ?? 400;
  const maxBounces = options.maxInternalReflections ?? 8;
  const forcedReflections = options.internalReflectionsBeforeExit ?? 0;
  const outside = body.outsideIndex ?? REFRACTIVE_INDEX.air;
  const inside = body.refractiveIndex;

  const incidentDirection = normalize(direction);
  const points: Vec2[] = [origin];

  const entry = nearestHit(origin, incidentDirection, body.vertices);
  if (!entry) {
    // Misses the body entirely: a straight line, no deviation, no shift.
    points.push(vec2(origin.x + incidentDirection.x * rayLength, origin.y + incidentDirection.y * rayLength));
    return { points, exitDirection: incidentDirection, internalReflections: 0, deviationRad: 0, lateralShift: 0 };
  }

  points.push(entry.point);
  let heading = refractDirection(incidentDirection, entry.normal, outside, inside);
  if (!heading) {
    // Cannot happen entering a denser medium, but a body may be specified as
    // rarer than its surroundings; reflect off the face instead of vanishing.
    heading = reflectDirection(incidentDirection, entry.normal);
    points.push(vec2(entry.point.x + heading.x * rayLength, entry.point.y + heading.y * rayLength));
    return { points, exitDirection: heading, internalReflections: 0, deviationRad: 0, lateralShift: 0 };
  }

  let current = entry.point;
  let internalReflections = 0;
  let exitDirection: Vec2 | null = null;

  for (let i = 0; i <= maxBounces; i++) {
    const hit = nearestHit(current, heading, body.vertices);
    if (!hit) break; // numerically escaped the body; stop rather than loop

    points.push(hit.point);
    const out = internalReflections < forcedReflections ? null : refractDirection(heading, hit.normal, inside, outside);
    if (out) {
      exitDirection = out;
      points.push(vec2(hit.point.x + out.x * rayLength, hit.point.y + out.y * rayLength));
      break;
    }
    heading = reflectDirection(heading, hit.normal);
    internalReflections++;
    current = hit.point;
  }

  if (!exitDirection) {
    // Ran out of bounces still inside; end the path at the last surface.
    return { points, exitDirection: null, internalReflections, deviationRad: 0, lateralShift: 0 };
  }

  const deviationRad = Math.acos(Math.min(1, Math.max(-1, incidentDirection.x * exitDirection.x + incidentDirection.y * exitDirection.y)));

  // Perpendicular distance from the emergent ray's start to the incident line.
  const emergentStart = points[points.length - 2] as Vec2;
  const dx = emergentStart.x - origin.x;
  const dy = emergentStart.y - origin.y;
  const lateralShift = Math.abs(dx * incidentDirection.y - dy * incidentDirection.x);

  return { points, exitDirection, internalReflections, deviationRad, lateralShift };
}

/**
 * Angle of deviation for a prism from the textbook relation
 * `D = i + e − A`, where `i` and `e` are the angles of incidence and
 * emergence and `A` is the refracting angle.
 */
export function prismDeviation(incidenceRad: number, emergenceRad: number, apexRad: number): number {
  return incidenceRad + emergenceRad - apexRad;
}

/**
 * Minimum deviation for a prism, where the ray passes symmetrically:
 * `n = sin((A + Dm)/2) / sin(A/2)`, solved for `Dm`.
 */
export function minimumDeviation(refractiveIndex: number, apexRad: number): number {
  return 2 * Math.asin(refractiveIndex * Math.sin(apexRad / 2)) - apexRad;
}

/**
 * Apparent depth of an object seen through a flat surface from directly above:
 * `real depth / apparent depth = n`. This is why a coin in a beaker of water
 * looks closer to the surface than it is (NCERT §9.3.1).
 */
export function apparentDepth(realDepth: number, n1: number, n2: number): number {
  return (realDepth * n2) / n1;
}
