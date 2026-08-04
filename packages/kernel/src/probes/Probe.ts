/**
 * Declarative reader over simulation state (PLAN.md §4.7). A V-I graph, a
 * pH meter, and an energy-pyramid readout are all this same primitive:
 * `read(state)` pulls one number out of engine state, and the registry keeps
 * a rolling history for `plot`-style compositions to consume. No simulation
 * hand-builds a readout or a graph axis.
 */
export interface ProbeSpec<TState, TValue = number> {
  readonly id: string;
  readonly label: string;
  readonly unit?: string;
  readonly format?: (value: TValue) => string;
  readonly read: (state: TState) => TValue;
}

export interface ProbeSample<TValue = number> {
  readonly time: number;
  readonly value: TValue;
}

interface ProbeEntry<TState, TValue> {
  readonly spec: ProbeSpec<TState, TValue>;
  readonly history: ProbeSample<TValue>[];
}

const DEFAULT_MAX_SAMPLES = 600;

export class ProbeRegistry<TState> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous value types across probes
  private readonly entries = new Map<string, ProbeEntry<TState, any>>();
  private readonly maxSamples: number;

  constructor(maxSamples = DEFAULT_MAX_SAMPLES) {
    this.maxSamples = maxSamples;
  }

  register<TValue>(spec: ProbeSpec<TState, TValue>): void {
    this.entries.set(spec.id, { spec, history: [] });
  }

  /** Reads every registered probe against `state` and appends to its history. Call once per fixed step. */
  sampleAll(state: TState, time: number): void {
    for (const entry of this.entries.values()) {
      const value = entry.spec.read(state);
      entry.history.push({ time, value });
      if (entry.history.length > this.maxSamples) entry.history.shift();
    }
  }

  getLatest<TValue = number>(id: string): TValue | undefined {
    const entry = this.entries.get(id);
    return entry?.history.at(-1)?.value as TValue | undefined;
  }

  getFormatted(id: string): string | undefined {
    const entry = this.entries.get(id);
    const latest = entry?.history.at(-1);
    if (!entry || latest === undefined) return undefined;
    const value = latest.value;
    return entry.spec.format ? entry.spec.format(value) : String(value);
  }

  getHistory<TValue = number>(id: string): readonly ProbeSample<TValue>[] {
    return (this.entries.get(id)?.history as ProbeSample<TValue>[] | undefined) ?? [];
  }

  getSpec<TValue = number>(id: string): ProbeSpec<TState, TValue> | undefined {
    return this.entries.get(id)?.spec;
  }

  listIds(): string[] {
    return [...this.entries.keys()];
  }

  clearHistory(): void {
    for (const entry of this.entries.values()) entry.history.length = 0;
  }
}
