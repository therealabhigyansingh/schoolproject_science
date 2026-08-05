/**
 * A numeric range a template turns into a slider. Shared rather than
 * redeclared per template: every template config needs the same shape, and
 * three identical local copies collide the moment they are all re-exported
 * from the package index.
 */
export interface RangeSpec {
  readonly min: number;
  readonly max: number;
  readonly default: number;
  readonly step?: number;
}
