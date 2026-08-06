import { type Vec2, normalize, vec2 } from '@sci/core-math';

/**
 * Refraction (NCERT Ch 9 §9.3, Ch 10 §10.3-10.4).
 *
 * One general tracer, not one per figure: a ray is pushed through a **convex
 * body** of given refractive index — a polygon or a circle — refracting at
 * each surface it crosses and reflecting internally when Snell's law has no
 * solution. A rectangle is the glass slab of Activity 9.11, a triangle is the
 * prism of Fig 10.4, a circle is the raindrop of Fig 10.7, and running the
 * same trace once per wavelength is dispersion. Writing a bespoke "slab" and
 * "prism" routine instead would duplicate the interesting part — the surface
 * interaction — in both.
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
 * Cauchy constants for real crown glass: 1.5131 in the deep red, 1.5309 in the
 * violet, and 1.5169 in the yellow — the 1.52 the syllabus quotes.
 *
 * Honest values, not stretched ones. Crown glass disperses by about 0.018
 * across the visible range, which through a classroom-sized prism is a
 * spectrum only a few pixels wide, so a picture of it does have to be
 * exaggerated somewhere. That belongs at the drawing end, where it can be a
 * single named factor that says what it is, rather than baked into a physical
 * constant where it silently corrupts every angle computed from it.
 */
export const CROWN_GLASS_CAUCHY = { a: 1.5038, b: 0.004555 } as const;

/**
 * The same for water, which is what a raindrop is made of — and, unlike the
 * glass constants above, **not** exaggerated.
 *
 * These are fitted to real water: 1.3308 at 700 nm, 1.3435 at 410 nm, giving
 * 1.3335 in the yellow. The rainbow is the one place in the syllabus where the
 * dispersion of a material produces a *number a student can check* — red at
 * about 42° from the antisolar direction and violet at about 40° (NCERT §10.5)
 * — and those angles come out of the refractive indices. Widening the spread
 * to make the bands easier to see would move the bow off 42° and quietly
 * contradict the text beside it.
 */
export const WATER_CAUCHY = { a: 1.3242, b: 0.00325 } as const;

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
  readonly vertices?: readonly Vec2[];
  /**
   * A circular body, intersected exactly. Takes precedence over `vertices`.
   *
   * A raindrop has to be a real circle rather than a many-sided polygon. The
   * whole of a rainbow lives in about two degrees, and a polygon quantises the
   * surface normal to half a facet — so at 72 sides the error in the normal is
   * larger than the effect, and adjacent colours land on different facets and
   * leave in directions a facet-width apart instead of a fraction of a degree.
   */
  readonly circle?: { readonly centre: Vec2; readonly radius: number };
  /**
   * A body with a single flat surface and no other side: everything on the far
   * side of the plane through `point` from `normal` is the medium. Takes
   * precedence over both of the above.
   *
   * This is what "the water" is in a picture of a boundary between two media
   * (NCERT §9.3.2). A ray that is totally internally reflected there goes back
   * down into the water and stays there — there is no second face for it to
   * escape through. Standing in for that with a large rectangle instead gives a
   * ray that reflects off the surface and then quietly refracts out through the
   * bottom of the picture, which is a different demonstration.
   */
  readonly halfPlane?: { readonly point: Vec2; readonly normal: Vec2 };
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
  /**
   * Angle between the emergent ray and the normal of the last surface it
   * crossed — the angle of emergence, `e` in `D = i + e − A`. Null where the
   * ray never got out.
   *
   * A magnitude, which is what a protractor against the emergent ray reads.
   * `D = i + e − A` needs a *signed* `e`, and the two agree over the whole
   * ordinary range of a prism — but not once the ray is refracted so far
   * inside the glass that it crosses the second face's normal (`r₁ > A`, which
   * takes a wide angle onto a narrow prism). There the emergent ray tips back
   * the other way, `e` is negative in the formula, and the measured angle is
   * still the positive number reported here.
   */
  readonly emergenceRad: number | null;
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

/** `t` below this counts as the surface the ray has just left, not one ahead of it. */
const SURFACE_EPSILON = 1e-7;

/** Nearest crossing of a circle strictly ahead of `origin`. */
function nearestCircleHit(origin: Vec2, direction: Vec2, centre: Vec2, radius: number): SurfaceHit | null {
  const ox = origin.x - centre.x;
  const oy = origin.y - centre.y;
  const b = ox * direction.x + oy * direction.y;
  const discriminant = b * b - (ox * ox + oy * oy - radius * radius);
  if (discriminant < 0) return null;

  const root = Math.sqrt(discriminant);
  const near = -b - root;
  const far = -b + root;
  const t = near > SURFACE_EPSILON ? near : far;
  if (t <= SURFACE_EPSILON) return null;

  const point = vec2(origin.x + direction.x * t, origin.y + direction.y * t);
  return { point, normal: vec2((point.x - centre.x) / radius, (point.y - centre.y) / radius), distance: t };
}

/** Nearest crossing of an infinite plane strictly ahead of `origin`. */
function nearestPlaneHit(origin: Vec2, direction: Vec2, on: Vec2, normal: Vec2): SurfaceHit | null {
  const denominator = direction.x * normal.x + direction.y * normal.y;
  if (Math.abs(denominator) < 1e-12) return null; // running parallel to the surface
  const t = ((on.x - origin.x) * normal.x + (on.y - origin.y) * normal.y) / denominator;
  if (t <= SURFACE_EPSILON) return null;
  return { point: vec2(origin.x + direction.x * t, origin.y + direction.y * t), normal, distance: t };
}

/** Nearest surface crossing strictly ahead of `origin`, or null if the ray misses the body. */
function nearestHit(origin: Vec2, direction: Vec2, body: RefractiveBody): SurfaceHit | null {
  if (body.halfPlane) return nearestPlaneHit(origin, direction, body.halfPlane.point, body.halfPlane.normal);
  if (body.circle) return nearestCircleHit(origin, direction, body.circle.centre, body.circle.radius);
  const vertices = body.vertices ?? [];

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
    // The epsilon steps the ray off the surface it just left, so it cannot
    // immediately re-hit it through floating-point noise.
    if (t <= SURFACE_EPSILON || u < -1e-9 || u > 1 + 1e-9) continue;

    if (!best || t < best.distance) {
      best = { point: vec2(origin.x + direction.x * t, origin.y + direction.y * t), normal: edgeNormal(a, b), distance: t };
    }
  }
  return best;
}

/**
 * Whether a point is inside the medium.
 *
 * Needed because a ray does not always start outside the glass. Total internal
 * reflection can only be shown by sending light *out* of a denser medium, so
 * the ray begins in the water and meets the surface from below (NCERT §9.3.3).
 * A tracer that assumes every ray enters from outside refracts that first
 * crossing the wrong way round — air into glass instead of glass into air —
 * which always has a solution, so the light is quietly let out at every angle
 * and there is no critical angle to find.
 */
function containsPoint(body: RefractiveBody, point: Vec2): boolean {
  if (body.halfPlane) {
    const { point: on, normal } = body.halfPlane;
    return (point.x - on.x) * normal.x + (point.y - on.y) * normal.y < -SURFACE_EPSILON;
  }
  if (body.circle) {
    const dx = point.x - body.circle.centre.x;
    const dy = point.y - body.circle.centre.y;
    return dx * dx + dy * dy < body.circle.radius * body.circle.radius;
  }

  // Convex, so "inside" is "on the same side of every edge". Testing the sign
  // of the cross product rather than the outward normal keeps this independent
  // of which way round the vertices are wound.
  const vertices = body.vertices ?? [];
  let sign = 0;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i] as Vec2;
    const b = vertices[(i + 1) % vertices.length] as Vec2;
    const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
    if (Math.abs(cross) < 1e-9) continue; // on the edge's line; says nothing
    const side = cross > 0 ? 1 : -1;
    if (sign === 0) sign = side;
    else if (side !== sign) return false;
  }
  return vertices.length > 0 && sign !== 0;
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

/** Angle between a ray and a surface normal, always taken as the acute one. */
function angleFromNormal(direction: Vec2, normal: Vec2): number {
  return Math.acos(Math.min(1, Math.abs(direction.x * normal.x + direction.y * normal.y)));
}

/**
 * Deviation and lateral shift of an emergent ray relative to the ray that went
 * in. Shared so a single body and a chain of bodies report them identically.
 */
function emergentMetrics(
  origin: Vec2,
  incidentDirection: Vec2,
  emergentStart: Vec2,
  exitDirection: Vec2,
): { deviationRad: number; lateralShift: number } {
  const deviationRad = Math.acos(
    Math.min(1, Math.max(-1, incidentDirection.x * exitDirection.x + incidentDirection.y * exitDirection.y)),
  );
  // Perpendicular distance from the emergent ray's start to the incident line.
  const dx = emergentStart.x - origin.x;
  const dy = emergentStart.y - origin.y;
  return { deviationRad, lateralShift: Math.abs(dx * incidentDirection.y - dy * incidentDirection.x) };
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

  let current = origin;
  let heading = incidentDirection;

  // A ray that starts inside the glass is already travelling in it: there is no
  // entry surface to refract at, and the first crossing it meets is a way out.
  if (!containsPoint(body, origin)) {
    const entry = nearestHit(origin, incidentDirection, body);
    if (!entry) {
      // Misses the body entirely: a straight line, no deviation, no shift.
      points.push(vec2(origin.x + incidentDirection.x * rayLength, origin.y + incidentDirection.y * rayLength));
      return { points, exitDirection: incidentDirection, internalReflections: 0, deviationRad: 0, lateralShift: 0, emergenceRad: null };
    }

    points.push(entry.point);
    const refracted = refractDirection(incidentDirection, entry.normal, outside, inside);
    if (!refracted) {
      // Cannot happen entering a denser medium, but a body may be specified as
      // rarer than its surroundings; reflect off the face instead of vanishing.
      const bounced = reflectDirection(incidentDirection, entry.normal);
      points.push(vec2(entry.point.x + bounced.x * rayLength, entry.point.y + bounced.y * rayLength));
      return { points, exitDirection: bounced, internalReflections: 0, deviationRad: 0, lateralShift: 0, emergenceRad: null };
    }
    current = entry.point;
    heading = refracted;
  }

  let internalReflections = 0;
  let exitDirection: Vec2 | null = null;
  let exitNormal: Vec2 | null = null;

  for (let i = 0; i <= maxBounces; i++) {
    const hit = nearestHit(current, heading, body);
    if (!hit) {
      // No further surface ahead, so the ray runs on inside the medium. That is
      // the ordinary fate of a totally internally reflected ray at a single
      // boundary — a half-plane has only the one face — and drawing it is the
      // whole demonstration, so the path gets a tail even though it never left.
      points.push(vec2(current.x + heading.x * rayLength, current.y + heading.y * rayLength));
      break;
    }

    points.push(hit.point);
    const out = internalReflections < forcedReflections ? null : refractDirection(heading, hit.normal, inside, outside);
    if (out) {
      exitDirection = out;
      exitNormal = hit.normal;
      points.push(vec2(hit.point.x + out.x * rayLength, hit.point.y + out.y * rayLength));
      break;
    }
    heading = reflectDirection(heading, hit.normal);
    internalReflections++;
    current = hit.point;
  }

  if (!exitDirection || !exitNormal) {
    // Ran out of bounces, or ran on forever inside: no emergent ray to measure.
    return { points, exitDirection: null, internalReflections, deviationRad: 0, lateralShift: 0, emergenceRad: null };
  }

  const emergentStart = points[points.length - 2] as Vec2;
  return {
    points,
    exitDirection,
    internalReflections,
    emergenceRad: angleFromNormal(exitDirection, exitNormal),
    ...emergentMetrics(origin, incidentDirection, emergentStart, exitDirection),
  };
}

/**
 * Traces one ray through several bodies in turn, each leg starting where the
 * last one left the glass.
 *
 * Newton's recombination experiment (NCERT Ch 10 §10.4, Fig 10.6) needs this:
 * a second, inverted prism only puts the spectrum back together if the light
 * that left the first prism actually passes through it. Tracing the two prisms
 * independently — or drawing the second one and tracing only the first — gives
 * a picture of the apparatus with none of the physics in it.
 *
 * Bodies the ray misses are simply skipped, so a chain is safe to hand any
 * arrangement of glass.
 */
export function traceRayThroughBodies(
  origin: Vec2,
  direction: Vec2,
  bodies: readonly RefractiveBody[],
  options: RayTraceOptions = {},
): TracedRay {
  const rayLength = options.rayLength ?? 400;
  const incidentDirection = normalize(direction);

  const points: Vec2[] = [origin];
  let from = origin;
  let heading = incidentDirection;
  let internalReflections = 0;
  let emergenceRad: number | null = null;

  for (const body of bodies) {
    // Each leg is traced with a short tail: it is discarded when the ray goes
    // on into the next body, and only the final leg's tail is drawn.
    const leg = traceRayThroughBody(from, heading, body, options);
    internalReflections += leg.internalReflections;

    if (leg.points.length <= 2) continue; // missed this body entirely

    if (!leg.exitDirection) {
      // Trapped inside: the path ends where the ray gave up.
      points.push(...leg.points.slice(1));
      return { points, exitDirection: null, internalReflections, deviationRad: 0, lateralShift: 0, emergenceRad: null };
    }

    // Everything except the origin (already present) and the tail.
    points.push(...leg.points.slice(1, -1));
    from = leg.points[leg.points.length - 2] as Vec2;
    heading = leg.exitDirection;
    // The angle of emergence is the one at the last piece of glass the light
    // actually leaves, so each leg that the ray gets through overwrites it.
    emergenceRad = leg.emergenceRad;
  }

  points.push(vec2(from.x + heading.x * rayLength, from.y + heading.y * rayLength));

  return {
    points,
    exitDirection: heading,
    internalReflections,
    emergenceRad,
    ...emergentMetrics(origin, incidentDirection, from, heading),
  };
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
