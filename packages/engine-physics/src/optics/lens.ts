import type { LensType } from './types.js';
import { classifyImage } from './convention.js';
import type { OpticalImageResult } from './types.js';

/** Signed focal length under the New Cartesian convention: positive for convex, negative for concave. */
export function lensFocalLength(type: LensType, magnitude: number): number {
  const abs = Math.abs(magnitude);
  return type === 'convex' ? abs : -abs;
}

/**
 * Solves the thin-lens formula 1/v - 1/u = 1/f for image distance `v`, and
 * derives magnification m = v/u (note: no minus sign here, unlike mirrors —
 * this is the other half of why sign conventions must live in one place).
 */
export function lensImage(u: number, f: number, objectHeight: number): OpticalImageResult {
  if (Math.abs(u) < 1e-9) {
    throw new RangeError('lensImage: object distance u must be non-zero (object cannot sit at the optical centre).');
  }
  const invV = 1 / f + 1 / u;
  if (Math.abs(invV) < 1e-12) {
    return classifyImage(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, objectHeight, false);
  }
  const v = 1 / invV;
  const m = v / u;
  return classifyImage(v, m, objectHeight, false);
}

export function lensPower(focalLengthMetres: number): number {
  return 1 / focalLengthMetres;
}
