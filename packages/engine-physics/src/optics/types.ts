export type MirrorType = 'concave' | 'convex';
export type LensType = 'convex' | 'concave';

/**
 * Result of solving the mirror/lens formula for one object position. All
 * distances follow the New Cartesian Sign Convention (see convention.ts) —
 * this is the ONE place that convention is applied (PLAN.md §9: "sign
 * conventions... implemented once in the optics subsystem and never
 * re-derived per simulation").
 */
export interface OpticalImageResult {
  /** Signed image distance from the pole/optical centre. */
  readonly v: number;
  /** Signed magnification (image height / object height). */
  readonly m: number;
  /** Image height for a unit-positive object height of `objectHeight`. */
  readonly imageHeight: number;
  readonly real: boolean;
  readonly erect: boolean;
  readonly sizeRelation: 'magnified' | 'diminished' | 'same-size';
  /** True when the image forms at infinity (object exactly at the focus) — v is not finite. */
  readonly atInfinity: boolean;
}

export interface PrincipalRay {
  readonly id: string;
  /** Ordered polyline points (bench coordinates: pole/optical-centre at x=0, principal axis = x-axis). */
  readonly points: readonly { x: number; y: number }[];
  /** Whether this ray (or its backward extension) is a dashed/virtual construction line. */
  readonly virtual?: boolean;
}
