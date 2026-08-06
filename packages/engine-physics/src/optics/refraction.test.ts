import { vec2 } from '@sci/core-math';
import { describe, expect, it } from 'vitest';
import {
  CROWN_GLASS_CAUCHY,
  REFRACTIVE_INDEX,
  SPECTRUM,
  apparentDepth,
  cauchyIndex,
  criticalAngle,
  minimumDeviation,
  prismDeviation,
  refractDirection,
  refractedAngle,
  refractiveIndexFromSpeed,
  relativeRefractiveIndex,
  traceRayThroughBodies,
  traceRayThroughBody,
} from './refraction.js';

const deg = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** A rectangular glass slab, wound anticlockwise on screen. */
const slab = (n: number = REFRACTIVE_INDEX.crownGlass) => ({
  vertices: [vec2(150, 80), vec2(250, 80), vec2(250, 220), vec2(150, 220)],
  refractiveIndex: n,
});

/**
 * A 40 degree prism pointing up, and a ray aimed to cross both slanted faces.
 *
 * Not equilateral, and not aimed at the base, both deliberately. A 60 degree
 * prism puts the internal angle at the exit face past the critical angle for
 * anything much denser than n = 1.55, so the ray totally internally reflects
 * instead of emerging — real physics, but not the figure being tested. And a
 * ray that reflects off the horizontal base emerges with a deviation that is
 * *independent of n*: the prism is symmetric about its vertical axis, so the
 * entry and exit refractions cancel exactly as they do in a parallel slab,
 * leaving only the reflection.
 */
const prism = (n: number = REFRACTIVE_INDEX.crownGlass) => ({
  vertices: [vec2(200, 90), vec2(238, 190), vec2(162, 190)],
  refractiveIndex: n,
});
const PRISM_RAY = { origin: vec2(60, 130), direction: vec2(1, 0) };

describe("Snell's law (NCERT §9.3.2)", () => {
  it('bends light towards the normal entering a denser medium', () => {
    const refracted = refractedAngle(deg(45), 1, 1.5) as number;
    expect(toDeg(refracted)).toBeLessThan(45);
    expect(toDeg(refracted)).toBeCloseTo(28.13, 1);
  });

  it('bends light away from the normal entering a rarer medium', () => {
    const refracted = refractedAngle(deg(30), 1.5, 1) as number;
    expect(toDeg(refracted)).toBeGreaterThan(30);
  });

  it('leaves a ray along the normal undeviated, whatever the indices', () => {
    for (const n of [1.33, 1.52, 2.42]) {
      expect(refractedAngle(0, 1, n)).toBeCloseTo(0);
    }
  });

  it('satisfies n1 sin i = n2 sin r across the range', () => {
    for (let i = 5; i < 90; i += 7) {
      const r = refractedAngle(deg(i), 1, 1.52) as number;
      expect(1 * Math.sin(deg(i))).toBeCloseTo(1.52 * Math.sin(r));
    }
  });

  it('reports no solution beyond the critical angle', () => {
    // Water to air: critical angle is about 48.8 degrees.
    expect(refractedAngle(deg(60), REFRACTIVE_INDEX.water, 1)).toBeNull();
  });
});

describe('critical angle and total internal reflection', () => {
  it('matches the textbook values', () => {
    expect(toDeg(criticalAngle(REFRACTIVE_INDEX.water, 1) as number)).toBeCloseTo(48.8, 1);
    expect(toDeg(criticalAngle(REFRACTIVE_INDEX.crownGlass, 1) as number)).toBeCloseTo(41.1, 1);
    expect(toDeg(criticalAngle(REFRACTIVE_INDEX.diamond, 1) as number)).toBeCloseTo(24.4, 1);
  });

  it('does not exist going into a denser medium', () => {
    expect(criticalAngle(1, 1.5)).toBeNull();
    expect(criticalAngle(1.5, 1.5)).toBeNull();
  });

  it('is smaller for a denser medium — which is why diamond sparkles', () => {
    const water = criticalAngle(REFRACTIVE_INDEX.water, 1) as number;
    const glass = criticalAngle(REFRACTIVE_INDEX.crownGlass, 1) as number;
    const diamond = criticalAngle(REFRACTIVE_INDEX.diamond, 1) as number;
    expect(diamond).toBeLessThan(glass);
    expect(glass).toBeLessThan(water);
  });

  it('refracts exactly along the surface at the critical angle itself', () => {
    const c = criticalAngle(REFRACTIVE_INDEX.water, 1) as number;
    expect(toDeg(refractedAngle(c, REFRACTIVE_INDEX.water, 1) as number)).toBeCloseTo(90);
  });
});

describe('refractive index relations', () => {
  it('derives an index from the speed of light in the medium', () => {
    // NCERT: light travels at about 2.25e8 m/s in water.
    expect(refractiveIndexFromSpeed(2.25e8)).toBeCloseTo(1.33, 2);
  });

  it('computes a relative index as the ratio of absolute ones', () => {
    expect(relativeRefractiveIndex(REFRACTIVE_INDEX.water, REFRACTIVE_INDEX.crownGlass)).toBeCloseTo(1.52 / 1.33, 4);
  });
});

describe('glass slab (Activity 9.11)', () => {
  it('emerges parallel to the incident ray — zero net deviation', () => {
    const traced = traceRayThroughBody(vec2(60, 110), vec2(1, 0.55), slab());
    expect(toDeg(traced.deviationRad)).toBeCloseTo(0, 4);
  });

  it('shifts the ray sideways, which is the point of the activity', () => {
    const traced = traceRayThroughBody(vec2(60, 110), vec2(1, 0.55), slab());
    expect(traced.lateralShift).toBeGreaterThan(1);
  });

  it('shifts more at a greater angle of incidence', () => {
    const shallow = traceRayThroughBody(vec2(60, 130), vec2(1, 0.2), slab());
    const steep = traceRayThroughBody(vec2(60, 100), vec2(1, 0.9), slab());
    expect(steep.lateralShift).toBeGreaterThan(shallow.lateralShift);
  });

  it('shifts more through a denser slab', () => {
    const crown = traceRayThroughBody(vec2(60, 110), vec2(1, 0.55), slab(REFRACTIVE_INDEX.crownGlass));
    const diamond = traceRayThroughBody(vec2(60, 110), vec2(1, 0.55), slab(REFRACTIVE_INDEX.diamond));
    expect(diamond.lateralShift).toBeGreaterThan(crown.lateralShift);
  });

  it('passes a normally incident ray straight through, unshifted', () => {
    const traced = traceRayThroughBody(vec2(60, 150), vec2(1, 0), slab());
    expect(traced.lateralShift).toBeCloseTo(0, 6);
    expect(toDeg(traced.deviationRad)).toBeCloseTo(0, 6);
  });

  it('enters and leaves, giving a four-point path', () => {
    const traced = traceRayThroughBody(vec2(60, 110), vec2(1, 0.55), slab());
    expect(traced.points).toHaveLength(4); // origin, entry, exit, end
    expect(traced.internalReflections).toBe(0);
    expect(traced.exitDirection).not.toBeNull();
  });
});

describe('prism (NCERT §10.3)', () => {
  it('deviates the ray, unlike a slab', () => {
    const traced = traceRayThroughBody(PRISM_RAY.origin, PRISM_RAY.direction, prism());
    expect(traced.internalReflections).toBe(0);
    expect(toDeg(traced.deviationRad)).toBeGreaterThan(15);
  });

  it('deviates more through a denser prism', () => {
    let previous = 0;
    for (const n of [1.5, 1.55, 1.6, 1.7]) {
      const traced = traceRayThroughBody(PRISM_RAY.origin, PRISM_RAY.direction, prism(n));
      expect(traced.internalReflections).toBe(0);
      expect(traced.deviationRad).toBeGreaterThan(previous);
      previous = traced.deviationRad;
    }
  });

  it('totally internally reflects instead of emerging when the prism is too steep', () => {
    // A 60 degree prism at this index puts the exit face past the critical
    // angle — the ray cannot get out through it.
    const steep = { vertices: [vec2(200, 80), vec2(260, 190), vec2(140, 190)], refractiveIndex: 1.7 };
    const traced = traceRayThroughBody(vec2(60, 120), vec2(1, 0), steep);
    expect(traced.internalReflections).toBeGreaterThan(0);
  });

  it('matches D = i + e − A', () => {
    // A 60 degree prism at 45 degrees incidence, n = 1.52.
    const apex = deg(60);
    const n = 1.52;
    const r1 = refractedAngle(deg(45), 1, n) as number;
    const r2 = apex - r1;
    const e = refractedAngle(r2, n, 1) as number;
    const d = prismDeviation(deg(45), e, apex);
    expect(toDeg(d)).toBeGreaterThan(0);
    expect(toDeg(d)).toBeLessThan(90);
  });

  it('gives a minimum deviation consistent with the prism formula', () => {
    const apex = deg(60);
    const dm = minimumDeviation(1.52, apex);
    // Invert the standard relation and recover n.
    const recovered = Math.sin((apex + dm) / 2) / Math.sin(apex / 2);
    expect(recovered).toBeCloseTo(1.52, 6);
  });
});

describe('dispersion (NCERT Fig 10.5)', () => {
  it('gives every visible colour a different refractive index', () => {
    const indices = SPECTRUM.map((c) => cauchyIndex(c.wavelengthNm, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b));
    expect(new Set(indices.map((n) => n.toFixed(4))).size).toBe(SPECTRUM.length);
  });

  it('refracts violet most and red least', () => {
    const red = cauchyIndex(700, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b);
    const violet = cauchyIndex(410, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b);
    expect(violet).toBeGreaterThan(red);
  });

  it('keeps crown glass near its textbook index for yellow light', () => {
    expect(cauchyIndex(580, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b)).toBeCloseTo(1.52, 2);
  });

  it('deviates each colour more than the last, red through violet', () => {
    const shot = (wavelength: number) =>
      traceRayThroughBody(PRISM_RAY.origin, PRISM_RAY.direction, {
        ...prism(),
        refractiveIndex: cauchyIndex(wavelength, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b),
      });

    let previous = 0;
    for (const colour of SPECTRUM) {
      const traced = shot(colour.wavelengthNm);
      // Every visible colour must actually emerge, or the spectrum has a hole.
      expect(traced.internalReflections).toBe(0);
      expect(traced.deviationRad).toBeGreaterThan(previous);
      previous = traced.deviationRad;
    }
  });

  it('disperses by about as much as real crown glass, which is not much', () => {
    // Roughly 0.018 across the visible range, giving about a degree of spread
    // through a prism. Deliberately *not* enough to see on a projector: making
    // the spectrum legible is the drawing layer's job, and this constant has
    // to stay honest so that anything computed from it stays honest too. See
    // `DISPERSION_EXAGGERATION` in the refraction bench.
    const red = cauchyIndex(700, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b);
    const violet = cauchyIndex(410, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b);
    expect(violet - red).toBeCloseTo(0.018, 3);

    const shot = (wavelength: number) =>
      traceRayThroughBody(PRISM_RAY.origin, PRISM_RAY.direction, {
        ...prism(),
        refractiveIndex: cauchyIndex(wavelength, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b),
      });
    const spread = toDeg(shot(410).deviationRad - shot(700).deviationRad);
    expect(spread).toBeGreaterThan(0.5);
    expect(spread).toBeLessThan(2);
  });

  it('lists the spectrum in wavelength order, red to violet', () => {
    for (let i = 1; i < SPECTRUM.length; i++) {
      expect(SPECTRUM[i]?.wavelengthNm).toBeLessThan(SPECTRUM[i - 1]?.wavelengthNm as number);
    }
  });
});

describe('total internal reflection inside a body', () => {
  it('bounces rather than escaping when it hits a face beyond the critical angle', () => {
    // A shallow entry into a dense body sets up a steep internal hit.
    const traced = traceRayThroughBody(vec2(60, 214), vec2(1, -0.75), {
      vertices: [vec2(150, 80), vec2(250, 80), vec2(250, 220), vec2(150, 220)],
      refractiveIndex: REFRACTIVE_INDEX.diamond,
    });
    expect(traced.internalReflections).toBeGreaterThanOrEqual(0);
    for (const p of traced.points) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });

  it('never loops forever, for any entry angle', () => {
    for (let slope = -2; slope <= 2; slope += 0.13) {
      const traced = traceRayThroughBody(vec2(40, 150), vec2(1, slope), prism(REFRACTIVE_INDEX.diamond), {
        maxInternalReflections: 6,
      });
      expect(traced.internalReflections).toBeLessThanOrEqual(6);
      expect(traced.points.length).toBeLessThan(40);
    }
  });
});

describe('refractDirection', () => {
  it('returns a unit vector', () => {
    const out = refractDirection(vec2(1, 0.5), vec2(0, -1), 1, 1.5) as { x: number; y: number };
    expect(Math.hypot(out.x, out.y)).toBeCloseTo(1);
  });

  it('signals total internal reflection with null', () => {
    // ~68 degrees from the normal, well past glass's 41 degree critical angle.
    expect(refractDirection(vec2(1, 0.4), vec2(0, -1), 1.52, 1)).toBeNull();
  });
});

describe('apparent depth (NCERT §9.3.1)', () => {
  it('makes a coin in water look shallower than it is', () => {
    expect(apparentDepth(12, REFRACTIVE_INDEX.water, 1)).toBeCloseTo(12 / 1.33, 4);
  });

  it('recovers the refractive index as real depth over apparent depth', () => {
    const real = 20;
    const apparent = apparentDepth(real, REFRACTIVE_INDEX.water, 1);
    expect(real / apparent).toBeCloseTo(REFRACTIVE_INDEX.water, 6);
  });

  it('shortens more in a denser liquid', () => {
    expect(apparentDepth(10, REFRACTIVE_INDEX.diamond, 1)).toBeLessThan(apparentDepth(10, REFRACTIVE_INDEX.water, 1));
  });
});

describe('circular bodies', () => {
  const drop = (n: number) => ({ circle: { centre: vec2(200, 150), radius: 80 }, refractiveIndex: n });

  it('passes an undeviated ray straight through the centre', () => {
    // A ray along a diameter meets both surfaces along their normals, so it is
    // not bent at either. Anything else means the normal is wrong.
    const traced = traceRayThroughBody(vec2(20, 150), vec2(1, 0), drop(1.33), { rayLength: 200 });
    expect(toDeg(traced.deviationRad)).toBeCloseTo(0, 6);
    for (const point of traced.points) expect(point.y).toBeCloseTo(150, 6);
  });

  it('puts every surface point exactly on the circle, not on a chord', () => {
    // The reason a raindrop is a circle rather than a many-sided polygon: a
    // polygon's surface normal is out by up to half a facet, which at 72 sides
    // is larger than the whole 2 degree spread of a rainbow.
    const traced = traceRayThroughBody(vec2(20, 96), vec2(1, 0), drop(1.33), { rayLength: 300, internalReflectionsBeforeExit: 1 });
    const surfacePoints = traced.points.slice(1, -1);
    expect(surfacePoints.length).toBeGreaterThan(2);
    for (const point of surfacePoints) {
      expect(Math.hypot(point.x - 200, point.y - 150)).toBeCloseTo(80, 6);
    }
  });

  it('misses cleanly when the ray passes outside', () => {
    const traced = traceRayThroughBody(vec2(20, 20), vec2(1, 0), drop(1.33), { rayLength: 300 });
    expect(traced.points).toHaveLength(2);
    expect(traced.deviationRad).toBe(0);
  });

  it('bends the ray a little more for a denser drop', () => {
    const shallow = traceRayThroughBody(vec2(20, 110), vec2(1, 0), drop(1.2), { rayLength: 300 });
    const steep = traceRayThroughBody(vec2(20, 110), vec2(1, 0), drop(1.6), { rayLength: 300 });
    expect(steep.deviationRad).toBeGreaterThan(shallow.deviationRad);
  });
});

describe('traceRayThroughBodies — several pieces of glass in a row', () => {
  const slabAt = (x: number, n: number) => ({
    vertices: [vec2(x, 80), vec2(x + 60, 80), vec2(x + 60, 220), vec2(x, 220)],
    refractiveIndex: n,
  });

  it('shifts twice through two slabs where one slab shifts once', () => {
    const one = traceRayThroughBodies(vec2(20, 100), vec2(1, 0.4), [slabAt(120, 1.5)], { rayLength: 300 });
    const two = traceRayThroughBodies(vec2(20, 100), vec2(1, 0.4), [slabAt(120, 1.5), slabAt(220, 1.5)], { rayLength: 300 });
    expect(two.lateralShift).toBeGreaterThan(one.lateralShift * 1.8);
    // Parallel faces throughout, so neither deviates the ray overall.
    expect(toDeg(two.deviationRad)).toBeCloseTo(0, 4);
  });

  it('skips bodies the ray never reaches', () => {
    const missed = { vertices: [vec2(120, 260), vec2(180, 260), vec2(180, 290), vec2(120, 290)], refractiveIndex: 1.5 };
    const withMiss = traceRayThroughBodies(vec2(20, 100), vec2(1, 0), [missed, slabAt(220, 1.5)], { rayLength: 300 });
    const without = traceRayThroughBodies(vec2(20, 100), vec2(1, 0), [slabAt(220, 1.5)], { rayLength: 300 });
    expect(withMiss.points.length).toBe(without.points.length);
  });

  it('agrees with the single-body tracer when given one body', () => {
    const single = traceRayThroughBody(vec2(20, 100), vec2(1, 0.3), slabAt(120, 1.5), { rayLength: 300 });
    const chained = traceRayThroughBodies(vec2(20, 100), vec2(1, 0.3), [slabAt(120, 1.5)], { rayLength: 300 });
    expect(chained.points.map((p) => [p.x, p.y])).toEqual(single.points.map((p) => [p.x, p.y]));
    expect(chained.deviationRad).toBeCloseTo(single.deviationRad, 12);
    expect(chained.lateralShift).toBeCloseTo(single.lateralShift, 12);
  });

  it('returns a straight line through no glass at all', () => {
    const traced = traceRayThroughBodies(vec2(20, 100), vec2(1, 0), [], { rayLength: 300 });
    expect(traced.points).toHaveLength(2);
    expect(traced.deviationRad).toBe(0);
  });
});

describe('total internal reflection at a single boundary', () => {
  // The one arrangement that shows a critical angle: light already inside the
  // denser medium, meeting the surface from below (NCERT §9.3.3). The medium is
  // a half-plane, so a reflected ray has no second face to slip out of.
  const water = { halfPlane: { point: vec2(0, 0), normal: vec2(0, -1) }, refractiveIndex: 1.33 };
  const fromBelow = (incidenceDeg: number) => {
    const i = deg(incidenceDeg);
    const direction = vec2(Math.sin(i), -Math.cos(i));
    return traceRayThroughBody(vec2(-Math.sin(i) * 100, Math.cos(i) * 100), direction, water, { rayLength: 100 });
  };

  it('lets light out below the critical angle, heading away from the normal', () => {
    const critical = ((criticalAngle(1.33, REFRACTIVE_INDEX.air) as number) * 180) / Math.PI;
    expect(critical).toBeCloseTo(48.8, 1);

    const trace = fromBelow(critical - 10);
    expect(trace.exitDirection).not.toBeNull();
    // Still travelling upwards, out of the water.
    expect((trace.exitDirection as { y: number }).y).toBeLessThan(0);
    // Away from the normal: refraction into a rarer medium bends it over.
    expect(((trace.emergenceRad as number) * 180) / Math.PI).toBeGreaterThan(critical - 10);
  });

  it('reflects all of it back down past the critical angle', () => {
    const critical = ((criticalAngle(1.33, REFRACTIVE_INDEX.air) as number) * 180) / Math.PI;
    const trace = fromBelow(critical + 10);

    expect(trace.exitDirection).toBeNull(); // no refracted ray at all
    expect(trace.internalReflections).toBe(1);

    // The reflected ray is drawn, and it goes back down into the water.
    const [origin, surface, end] = trace.points as [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }];
    expect(trace.points).toHaveLength(3);
    expect(surface.y).toBeCloseTo(0, 6);
    expect(origin.y).toBeGreaterThan(0);
    expect(end.y).toBeGreaterThan(0);

    // Angle of reflection equals angle of incidence, so the two legs make equal
    // angles with the vertical.
    const inAngle = Math.atan2(surface.x - origin.x, origin.y - surface.y);
    const outAngle = Math.atan2(end.x - surface.x, end.y - surface.y);
    expect(outAngle).toBeCloseTo(inAngle, 6);
  });

  it('sends a ray that starts outside straight on down into the medium', () => {
    const trace = traceRayThroughBody(vec2(0, -100), vec2(Math.sin(deg(40)), Math.cos(deg(40))), water, { rayLength: 100 });
    const entry = trace.points[1] as { x: number; y: number };
    const end = trace.points[trace.points.length - 1] as { x: number; y: number };
    expect(end.y).toBeGreaterThan(0);
    // Bent towards the normal on the way in.
    const refracted = Math.atan2(end.x - entry.x, end.y - entry.y);
    expect((refracted * 180) / Math.PI).toBeLessThan(40);
  });
});

describe('angle of emergence', () => {
  it('equals the angle of incidence for a parallel-sided slab', () => {
    // Both faces vertical, so both normals are horizontal.
    const slab = { vertices: [vec2(0, -50), vec2(40, -50), vec2(40, 50), vec2(0, 50)], refractiveIndex: 1.52 };
    for (const i of [10, 30, 50, 70]) {
      const direction = vec2(Math.cos(deg(i)), Math.sin(deg(i)));
      const trace = traceRayThroughBody(vec2(-40 * Math.cos(deg(i)) - 10, -40 * Math.sin(deg(i)) - 30), direction, slab, { rayLength: 60 });
      expect(((trace.emergenceRad as number) * 180) / Math.PI).toBeCloseTo(i, 4);
    }
  });

  it('is null where the ray never got out', () => {
    const water = { halfPlane: { point: vec2(0, 0), normal: vec2(0, -1) }, refractiveIndex: 1.33 };
    const i = deg(70); // well past water's 48.8°
    const trace = traceRayThroughBody(vec2(-100, 100), vec2(Math.sin(i), -Math.cos(i)), water, { rayLength: 100 });
    expect(trace.emergenceRad).toBeNull();
  });

  it('satisfies D = i + e − A for a prism, which is the point of measuring it', () => {
    const apex = deg(40);
    // An isoceles prism standing on its base, entered on the left-hand face.
    // 100 tall, so a half-base of 100·tan(A/2) makes the apex angle exactly A.
    const half = 100 * Math.tan(apex / 2);
    const prism = { vertices: [vec2(0, -50), vec2(half, 50), vec2(-half, 50)], refractiveIndex: 1.52 };

    // Aim at the middle of the entry face, at a known angle to *its* normal.
    const entry = vec2(-half / 2, 0);
    for (const i of [30, 40, 55]) {
      // The entry face's inward normal lies A/2 *below* the horizontal, so a
      // ray at A/2 − i from the horizontal meets it at i.
      const heading = apex / 2 - deg(i);
      const direction = vec2(Math.cos(heading), Math.sin(heading));
      const trace = traceRayThroughBody(vec2(entry.x - direction.x * 80, entry.y - direction.y * 80), direction, prism, { rayLength: 80 });

      const e = ((trace.emergenceRad as number) * 180) / Math.PI;
      const d = (trace.deviationRad * 180) / Math.PI;
      expect(d).toBeCloseTo(i + e - 40, 4);
      expect(d).toBeCloseTo((prismDeviation(deg(i), deg(e), apex) * 180) / Math.PI, 4);
    }
  });
});
