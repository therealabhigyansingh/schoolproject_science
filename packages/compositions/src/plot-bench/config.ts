import type { RangeSpec } from '../shared/range.js';

/**
 * Plot bench template (PLAN.md §6.10). A live graph of one or more relations,
 * with sliders for the constants and a draggable cursor.
 *
 * The template owns axes, gridlines, curve sampling, discontinuity handling,
 * the cursor and the readouts. A catalog entry supplies the *relation* — as a
 * pure function, since a formula is the one thing here that genuinely cannot
 * be expressed as data. Everything around it still is.
 *
 * This covers the syllabus items that are a formula rather than a picture:
 * the mirror and lens formulae, resistivity, and the electricity bill.
 */

export interface PlotAxis {
  readonly label: string;
  readonly unit?: string;
  readonly min: number;
  readonly max: number;
  /** Draw an emphasised line at zero — needed wherever the quantity is signed. */
  readonly zeroLine?: boolean;
  /**
   * Let the axis grow past `max` when the curves need the room (y axis only).
   *
   * Some relations sweep over orders of magnitude as their constants move —
   * a monthly electricity bill runs from a few rupees to several thousand
   * across the sliders — and no fixed axis can hold all of it. Without this
   * the curve simply leaves the frame and the graph goes blank, which looks
   * like a broken simulation rather than a large number. `max` stays the
   * *smallest* the axis will be, so a curve near zero is never blown up to
   * fill the frame and made to look bigger than it is.
   */
  readonly grows?: boolean;
}

export type PlotParams = Record<string, number | string>;

export interface PlotCurve {
  readonly id: string;
  readonly label: string;
  readonly colour: string;
  /**
   * The relation being plotted. Return `null` where it is undefined — at a
   * pole, or outside the domain — and the template breaks the line there
   * rather than drawing a spurious near-vertical jump across the asymptote.
   */
  readonly evaluate: (x: number, params: PlotParams) => number | null;
  readonly dashed?: boolean;
}

export interface PlotNumberControl extends RangeSpec {
  readonly kind?: 'number';
  readonly key: string;
  readonly label: string;
  readonly unit?: string;
}

export interface PlotSelectControl {
  readonly kind: 'select';
  readonly key: string;
  readonly label: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly default: string;
}

export type PlotControl = PlotNumberControl | PlotSelectControl;

export interface PlotReadout {
  readonly id: string;
  readonly label: string;
  readonly unit?: string;
  /** Computed from the current parameters and the cursor position. */
  readonly compute: (params: PlotParams, cursorX: number) => number | null;
  readonly digits?: number;
}

export interface PlotBenchConfig {
  readonly id: string;
  readonly title: string;
  readonly x: PlotAxis;
  readonly y: PlotAxis;
  readonly curves: readonly PlotCurve[];
  readonly controls?: readonly PlotControl[];
  /** A movable vertical cursor. Defaults to the middle of the x axis. */
  readonly cursor?: { readonly label: string } & Partial<RangeSpec>;
  readonly readouts?: readonly PlotReadout[];
  readonly hint?: string;
}
