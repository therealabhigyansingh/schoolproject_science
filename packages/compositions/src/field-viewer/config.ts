/**
 * Field viewer template config (PLAN.md §6.4). A catalog entry names a source
 * type and which of its properties the teacher may vary; the template owns
 * field-line tracing, the source artwork, the compass probe and the controls.
 */

export type FieldSourceKind = 'bar-magnet' | 'straight-wire' | 'loop' | 'solenoid';

export interface RangeSpec {
  readonly min: number;
  readonly max: number;
  readonly default: number;
  readonly step?: number;
}

export interface FieldViewerConfig {
  readonly id: string;
  readonly title: string;
  readonly source: FieldSourceKind;
  /** Current control. Ignored for a bar magnet, which has no current. */
  readonly current?: RangeSpec;
  /** Turns control — solenoid only. */
  readonly turns?: RangeSpec;
  /** Offer a control to reverse the current / flip the poles. Default true. */
  readonly allowReverse?: boolean;
  /** Show a compass needle the teacher can move around the field. Default true. */
  readonly showCompass?: boolean;
  /** Where the compass starts, in stage coordinates. Defaults to a sensible spot per source. */
  readonly compassStart?: { readonly x: number; readonly y: number };
  /** Animate markers travelling along the field lines to show their direction. Default true. */
  readonly showFlowDirection?: boolean;
  readonly hint?: string;
}
