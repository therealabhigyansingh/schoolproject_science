import type { OpticalImageResult } from './types.js';

/**
 * New Cartesian Sign Convention (NCERT Ch 9 / Ch 10), the single source of
 * truth for every mirror and lens sign in this package:
 *
 *  - All distances measured from the pole (mirrors) or optical centre (lenses).
 *  - Distances measured in the direction of incident light (left→right) are
 *    positive; against it (right→left) are negative.
 *  - The object is always placed to the left, so object distance `u` is
 *    always negative.
 *  - Heights measured upward from the principal axis are positive.
 *
 * Consequences that fall out of this (verified in optics.test.ts against
 * textbook worked examples):
 *  - Concave mirror focal length is negative; convex mirror focal length is positive.
 *  - Convex lens focal length is positive; concave lens focal length is negative.
 */
export const EPSILON = 1e-9;

export function classifyImage(v: number, m: number, objectHeight: number, isMirror: boolean): OpticalImageResult {
  const atInfinity = !Number.isFinite(v);
  // Mirrors: real images form in front of the mirror (v < 0, same side as the object).
  // Lenses: real images form on the far side from the object (v > 0).
  const real = atInfinity ? false : isMirror ? v < 0 : v > 0;
  const erect = m > 0;
  const absM = Math.abs(m);
  const sizeRelation: OpticalImageResult['sizeRelation'] =
    Math.abs(absM - 1) < EPSILON ? 'same-size' : absM > 1 ? 'magnified' : 'diminished';

  return {
    v,
    m,
    imageHeight: atInfinity ? Number.POSITIVE_INFINITY : m * objectHeight,
    real,
    erect,
    sizeRelation,
    atInfinity,
  };
}

export function describeImage(result: OpticalImageResult, elementLabel = 'optical element'): string {
  if (result.atInfinity) return 'Image forms at infinity (object at the focus).';
  const nature = result.real ? 'real' : 'virtual';
  const orientation = result.erect ? 'erect' : 'inverted';
  return `${capitalise(nature)}, ${orientation}, ${result.sizeRelation.replace('-', ' ')} image at ${Math.abs(result.v).toFixed(1)} units from the ${elementLabel}.`;
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
