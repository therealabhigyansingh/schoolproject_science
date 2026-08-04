/**
 * Ray-optics bench template (PLAN.md §6.1). Config-driven so most of
 * Cluster A (plane/curved mirrors, convex/concave lenses) ships as a data
 * entry against this one template rather than a bespoke simulation class —
 * this generalises the Phase 0 P-02 pilot (`ConcaveMirrorSim`) rather than
 * replacing it.
 */
export type CurveType = 'concave' | 'convex';
export type ElementKind = 'plane-mirror' | 'curved-mirror' | 'lens';

export interface Range {
  readonly min: number;
  readonly max: number;
  readonly default: number;
  readonly step?: number;
}

export interface RayOpticsBenchConfig {
  readonly id: string;
  readonly title: string;
  readonly elementKind: ElementKind;
  /** Ignored for `plane-mirror`. Required for `curved-mirror` and `lens`. */
  readonly curveType?: CurveType;
  /** Shows a Concave/Convex (or Convex/Concave) select letting the teacher flip element type live. */
  readonly allowElementTypeToggle?: boolean;
  /** Ignored for `plane-mirror`, which has no focal length. */
  readonly focalLength?: Range;
  readonly objectDistance: Range;
  readonly objectHeight: Range;
}
