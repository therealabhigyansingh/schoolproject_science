import { type ParamSchema, type ParamValues, clampToSpec, defaultValues } from './types.js';

type Listener<S extends ParamSchema> = (values: ParamValues<S>) => void;

const HISTORY_LIMIT = 50;

/**
 * Owns the live value of every declared parameter for one simulation
 * instance. This is the single mutation point the control panel, presets,
 * URL deep-links, teacher-lock, and undo/redo all go through — no simulation
 * should read/write parameter state any other way.
 */
export class ParamController<S extends ParamSchema> {
  readonly schema: S;
  private values: ParamValues<S>;
  private readonly locked = new Set<keyof S>();
  private readonly listeners = new Set<Listener<S>>();
  private readonly undoStack: ParamValues<S>[] = [];
  private readonly redoStack: ParamValues<S>[] = [];

  constructor(schema: S, initial?: Partial<ParamValues<S>>) {
    this.schema = schema;
    this.values = { ...defaultValues(schema), ...initial };
  }

  /**
   * Returns the current value snapshot. `this.values` is always REPLACED
   * (never mutated in place) on every write, so this reference is stable
   * between renders whenever nothing has changed — required for
   * `useSyncExternalStore` (see `useParamValues`) to not loop or warn.
   */
  getAll(): ParamValues<S> {
    return this.values;
  }

  get<K extends keyof S>(key: K): ParamValues<S>[K] {
    return this.values[key];
  }

  /**
   * Live-preview set (e.g. during a slider drag). Does not push undo history
   * — call `commit()` once the interaction settles (pointer-up) to snapshot it.
   */
  set<K extends keyof S>(key: K, value: ParamValues<S>[K]): void {
    if (this.locked.has(key)) return;
    const spec = this.schema[key];
    if (!spec) return;
    const clamped = clampToSpec(spec, value) as ParamValues<S>[K];
    if (clamped === this.values[key]) return;
    this.values = { ...this.values, [key]: clamped };
    this.emit();
  }

  setMany(patch: Partial<ParamValues<S>>): void {
    const next = { ...this.values };
    let changed = false;
    for (const key of Object.keys(patch) as (keyof S)[]) {
      if (this.locked.has(key)) continue;
      const spec = this.schema[key];
      if (!spec) continue;
      const clamped = clampToSpec(spec, patch[key]) as ParamValues<S>[typeof key];
      if (clamped !== next[key]) {
        next[key] = clamped;
        changed = true;
      }
    }
    if (changed) {
      this.values = next;
      this.emit();
    }
  }

  /** Snapshots the current values onto the undo stack. Call after a discrete interaction completes. */
  commit(): void {
    this.undoStack.push({ ...this.values });
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  undo(): void {
    const previous = this.undoStack.pop();
    if (!previous) return;
    this.redoStack.push({ ...this.values });
    this.values = previous;
    this.emit();
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push({ ...this.values });
    this.values = next;
    this.emit();
  }

  reset(): void {
    this.values = defaultValues(this.schema);
    this.emit();
  }

  /** Teacher mode: prevents student interaction with a parameter without hiding it. */
  lock(key: keyof S): void {
    this.locked.add(key);
  }

  unlock(key: keyof S): void {
    this.locked.delete(key);
  }

  isLocked(key: keyof S): boolean {
    return this.locked.has(key);
  }

  subscribe(listener: Listener<S>): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snapshot = { ...this.values };
    for (const listener of this.listeners) listener(snapshot);
  }

  /** Serialises non-default values into URLSearchParams for deep-linking. */
  toSearchParams(): URLSearchParams {
    const params = new URLSearchParams();
    for (const key of Object.keys(this.schema)) {
      const spec = this.schema[key];
      const value = this.values[key as keyof S];
      if (spec && value !== spec.default) {
        params.set(key, String(value));
      }
    }
    return params;
  }

  fromSearchParams(params: URLSearchParams): void {
    const patch: Record<string, unknown> = {};
    for (const key of Object.keys(this.schema)) {
      const spec = this.schema[key];
      if (!spec || !params.has(key)) continue;
      const raw = params.get(key) as string;
      patch[key] = spec.kind === 'number' ? Number(raw) : spec.kind === 'boolean' ? raw === 'true' : raw;
    }
    this.setMany(patch as Partial<ParamValues<S>>);
  }
}
