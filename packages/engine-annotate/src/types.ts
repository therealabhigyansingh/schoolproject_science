import type { Vec2 } from '@sci/core-math';

/**
 * Everything in this package is a pure function from (anchors + spec) to
 * scene nodes (PLAN.md §5.4). It imports nothing from any engine or any
 * simulation — the only coupling to a simulation is through the anchor
 * name strings a spec references, resolved at build time against whatever
 * `AnchorRegistry` snapshot the caller passes in.
 */

/** References either a live named anchor or a fixed point in scene space. */
export type PointRef = { readonly anchor: string } | { readonly point: Vec2 };

export type Curve = 'straight' | 'arc' | 'elbow';
export type MarkerKind = 'arrow' | 'none' | 'dot';

export interface ArrowSpec {
  readonly id: string;
  readonly from: PointRef;
  readonly to: PointRef;
  readonly curve?: Curve;
  /** For `curve: 'arc'`: signed bend amount as a fraction of the segment length. */
  readonly bend?: number;
  readonly color?: string;
  readonly width?: number;
  readonly dashed?: boolean;
  /** Animates a flowing dash pattern via stroke-dashoffset — for "flow" arrows (current, blood, transpiration...). */
  readonly animated?: boolean;
  readonly markerStart?: MarkerKind;
  readonly markerEnd?: MarkerKind;
  readonly className?: string;
}

export type LabelVariant = 'plain' | 'pill' | 'badge';

export interface LabelSpec {
  readonly id: string;
  readonly anchor: PointRef;
  readonly text: string;
  /** Preferred offset from the anchor, in scene units. The auto-layout pass may adjust this to avoid collisions. */
  readonly offset?: Vec2;
  readonly leader?: boolean;
  readonly variant?: LabelVariant;
  readonly fontSize?: number;
  readonly color?: string;
  /** Numbered step marker (e.g. "1", "2") shown before the text — for sequenced instructional overlays. */
  readonly stepNumber?: number;
}

export interface AnnotationSceneSpec {
  readonly arrows?: readonly ArrowSpec[];
  readonly labels?: readonly LabelSpec[];
}

/** One step of a story-mode overlay track (PLAN.md §4.7 / §5.4): reveals are cumulative up to the current timeline time. */
export interface AnnotationStep {
  readonly id: string;
  readonly time: number;
  readonly label?: string;
  readonly revealArrows?: readonly string[];
  readonly revealLabels?: readonly string[];
  readonly highlightAnchors?: readonly string[];
}

export interface AnnotationTrack {
  readonly steps: readonly AnnotationStep[];
}
