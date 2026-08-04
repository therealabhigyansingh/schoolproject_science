/**
 * Declarative parameter specs (PLAN.md §4.4). A simulation declares its
 * inputs once, as data, and gets a control panel, URL serialisation,
 * presets, teacher-locking, undo/redo and validation for free — see
 * ParamController. No simulation should ever hand-build a slider.
 */

export interface NumberParamSpec {
  readonly kind: 'number';
  readonly label: string;
  readonly unit?: string;
  readonly min: number;
  readonly max: number;
  readonly default: number;
  readonly step?: number;
  /** Cosmetic hint for controls that render a signed axis (e.g. Cartesian optics convention). */
  readonly sign?: 'cartesian' | 'unsigned';
  readonly description?: string;
}

export interface SelectOption<T extends string = string> {
  readonly value: T;
  readonly label: string;
}

export interface SelectParamSpec<T extends string = string> {
  readonly kind: 'select';
  readonly label: string;
  readonly options: readonly SelectOption<T>[];
  readonly default: T;
  readonly description?: string;
}

export interface BooleanParamSpec {
  readonly kind: 'boolean';
  readonly label: string;
  readonly default: boolean;
  readonly description?: string;
}

export type ParamSpec = NumberParamSpec | SelectParamSpec<string> | BooleanParamSpec;

export type ParamSchema = Record<string, ParamSpec>;

type ValueOf<S extends ParamSpec> = S extends NumberParamSpec
  ? number
  : S extends BooleanParamSpec
    ? boolean
    : S extends SelectParamSpec<infer T>
      ? T
      : never;

export type ParamValues<S extends ParamSchema> = {
  [K in keyof S]: ValueOf<S[K]>;
};

/** Identity function that exists purely to anchor inference of `ParamValues<T>` at the call site. */
export function defineParams<S extends ParamSchema>(schema: S): S {
  return schema;
}

export function defaultValues<S extends ParamSchema>(schema: S): ParamValues<S> {
  const values = {} as ParamValues<S>;
  for (const key of Object.keys(schema)) {
    (values as Record<string, unknown>)[key] = schema[key]?.default;
  }
  return values;
}

export function clampToSpec(spec: ParamSpec, value: unknown): unknown {
  if (spec.kind === 'number') {
    const n = typeof value === 'number' && Number.isFinite(value) ? value : spec.default;
    const stepped = spec.step ? Math.round(n / spec.step) * spec.step : n;
    return Math.min(spec.max, Math.max(spec.min, stepped));
  }
  if (spec.kind === 'boolean') {
    return typeof value === 'boolean' ? value : spec.default;
  }
  if (spec.kind === 'select') {
    const valid = spec.options.some((o) => o.value === value);
    return valid ? value : spec.default;
  }
  return value;
}
