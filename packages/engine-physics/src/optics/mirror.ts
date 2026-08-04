import type { MirrorType } from './types.js';
import { classifyImage } from './convention.js';
import type { OpticalImageResult } from './types.js';

/** Signed focal length under the New Cartesian convention: negative for concave, positive for convex. */
export function mirrorFocalLength(type: MirrorType, magnitude: number): number {
  const abs = Math.abs(magnitude);
  return type === 'concave' ? -abs : abs;
}

/**
 * Solves the mirror formula 1/v + 1/u = 1/f for image distance `v`, and
 * derives magnification m = -v/u. `u` must be negative (object always in
 * front of the mirror, per convention.ts) and `objectHeight` positive.
 */
export function mirrorImage(u: number, f: number, objectHeight: number): OpticalImageResult {
  if (Math.abs(u) < 1e-9) {
    throw new RangeError('mirrorImage: object distance u must be non-zero (object cannot sit at the pole).');
  }
  const invV = 1 / f - 1 / u;
  if (Math.abs(invV) < 1e-12) {
    return classifyImage(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, objectHeight, true);
  }
  const v = 1 / invV;
  const m = -v / u;
  return classifyImage(v, m, objectHeight, true);
}
