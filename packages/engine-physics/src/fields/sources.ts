import { type Vec2, vec2 } from '@sci/core-math';

/**
 * Magnetostatic field model (PLAN.md §6.4).
 *
 * **Deviation from the original plan, adopted after review.** §6.4 called for
 * "precomputed streamlines for each source type — table/formula-driven, not a
 * general solver". What is here instead is a very small solver, because it
 * turned out to be *less* code, not more, and strictly better for teaching:
 *
 * Every Ch 12 source reduces to a handful of point elements in the plane —
 * a bar magnet is two poles, a straight conductor is one wire seen end-on, a
 * circular loop is two antiparallel wire crossings, a solenoid is 2N of them.
 * So there is one field function and one streamline tracer, and each "source
 * type" is just a function returning elements. Four hand-tabulated curve sets
 * would have been more code and more to get wrong.
 *
 * The decisive advantage is that the compass probe samples the *same* field
 * the lines are traced from, so the needle can never disagree with the
 * drawing. With lookup tables they are two independent things that have to be
 * kept consistent by hand.
 *
 * Scale note: constants like μ₀/4π are omitted throughout. Field lines show
 * *direction*, and the compass needle shows direction too; nothing in the
 * syllabus asks for a magnitude in tesla, so carrying real units would add
 * unit-conversion bugs for no visible benefit.
 *
 * **Coordinate convention: screen space, +y downwards**, matching the SVG
 * viewBox the result is drawn into. This is load-bearing for the wire field,
 * not a detail. Handedness depends on the sign of y: the textbook azimuthal
 * formula, written for the usual +y-up axes and then drawn straight into SVG,
 * produces a field circulating the *wrong way* — which would teach the right-
 * hand thumb rule backwards. The perpendicular below is chosen so that a
 * positive (out-of-the-page) current circulates anticlockwise **as drawn**,
 * which is what the right-hand thumb rule predicts for a current coming toward
 * the viewer. `sources.test.ts` pins this down explicitly.
 */

export type FieldElement =
  /** A long straight conductor seen end-on. Positive current flows out of the page. */
  | { readonly kind: 'wire'; readonly position: Vec2; readonly current: number }
  /** A magnetic pole. Positive is north (field points away from it). */
  | { readonly kind: 'pole'; readonly position: Vec2; readonly strength: number };

/** Inside this radius of an element the field is singular; treated as "inside the source". */
export const CORE_RADIUS = 4;

/**
 * Superposed field at `p`. Wires contribute an azimuthal 1/r field (Ampère);
 * poles contribute a radial 1/r² field. Everything else is built from these.
 */
export function fieldAt(elements: readonly FieldElement[], p: Vec2): Vec2 {
  let bx = 0;
  let by = 0;
  for (const element of elements) {
    const dx = p.x - element.position.x;
    const dy = p.y - element.position.y;
    const r2 = dx * dx + dy * dy;
    if (r2 < CORE_RADIUS * CORE_RADIUS) continue;

    if (element.kind === 'wire') {
      // B is perpendicular to the radius and falls off as 1/r. Dividing the
      // perpendicular by r² gives both the normalisation and the 1/r fall-off
      // in one step. The perpendicular is (dy, -dx) rather than (-dy, dx)
      // because +y points down here — see the coordinate note above.
      bx += (element.current * dy) / r2;
      by += (-element.current * dx) / r2;
    } else {
      const r = Math.sqrt(r2);
      const r3 = r2 * r;
      bx += (element.strength * dx) / r3;
      by += (element.strength * dy) / r3;
    }
  }
  return vec2(bx, by);
}

/** True when `p` sits inside any element's core, where the field is not defined. */
export function insideSource(elements: readonly FieldElement[], p: Vec2): boolean {
  return elements.some((element) => {
    const dx = p.x - element.position.x;
    const dy = p.y - element.position.y;
    return dx * dx + dy * dy < CORE_RADIUS * CORE_RADIUS;
  });
}

// --- Source builders. Each returns elements; none of them know about drawing. ---

export interface BarMagnetSpec {
  readonly centre: Vec2;
  /** Pole separation. The drawn magnet body spans this length. */
  readonly length: number;
  readonly strength?: number;
  /** Rotation of the N-S axis, in degrees, measured from +x. */
  readonly rotationDeg?: number;
  /** Swap which end is north. */
  readonly reversed?: boolean;
}

export function barMagnet(spec: BarMagnetSpec): FieldElement[] {
  const strength = spec.strength ?? 1;
  const half = spec.length / 2;
  const angle = ((spec.rotationDeg ?? 0) * Math.PI) / 180;
  const ax = Math.cos(angle) * half;
  const ay = Math.sin(angle) * half;
  const sign = spec.reversed ? -1 : 1;
  return [
    // North at the +axis end: field lines emerge here and re-enter at south.
    { kind: 'pole', position: vec2(spec.centre.x + ax, spec.centre.y + ay), strength: sign * strength },
    { kind: 'pole', position: vec2(spec.centre.x - ax, spec.centre.y - ay), strength: -sign * strength },
  ];
}

export interface StraightWireSpec {
  readonly position: Vec2;
  /** Positive is out of the page, negative into it — the right-hand thumb rule's two cases. */
  readonly current: number;
}

export function straightWire(spec: StraightWireSpec): FieldElement[] {
  return [{ kind: 'wire', position: spec.position, current: spec.current }];
}

export interface CurrentLoopSpec {
  readonly centre: Vec2;
  readonly radius: number;
  readonly current: number;
}

/**
 * A circular loop seen edge-on: the plane of the diagram cuts the loop at two
 * points, where the current crosses it in opposite directions. Superposing two
 * straight-wire fields is not an approximation here — it is what that slice
 * through the loop actually is.
 */
export function currentLoop(spec: CurrentLoopSpec): FieldElement[] {
  return [
    { kind: 'wire', position: vec2(spec.centre.x, spec.centre.y - spec.radius), current: spec.current },
    { kind: 'wire', position: vec2(spec.centre.x, spec.centre.y + spec.radius), current: -spec.current },
  ];
}

export interface SolenoidSpec {
  readonly centre: Vec2;
  readonly length: number;
  readonly radius: number;
  readonly turns: number;
  readonly current: number;
}

/** A solenoid is a row of loops — 2N wire crossings, alternating sign top and bottom. */
export function solenoid(spec: SolenoidSpec): FieldElement[] {
  const turns = Math.max(1, Math.round(spec.turns));
  const elements: FieldElement[] = [];
  const span = spec.length;
  for (let i = 0; i < turns; i++) {
    // Spread turns evenly across the body, centred; a single turn sits mid-body.
    const t = turns === 1 ? 0.5 : i / (turns - 1);
    const x = spec.centre.x - span / 2 + t * span;
    elements.push(
      { kind: 'wire', position: vec2(x, spec.centre.y - spec.radius), current: spec.current },
      { kind: 'wire', position: vec2(x, spec.centre.y + spec.radius), current: -spec.current },
    );
  }
  return elements;
}
