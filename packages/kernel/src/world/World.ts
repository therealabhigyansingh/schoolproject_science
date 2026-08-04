/**
 * ECS-lite world (PLAN.md §4.3). Entities are integer handles; components
 * are named data buckets attached to entities. This is intentionally NOT a
 * full ECS with archetype storage or automatic static-analysis of system
 * bodies (JS gives no reliable way to introspect what a function reads and
 * writes) — it is a thin, explicit bookkeeping layer whose only job is to
 * make multi-system simulations (e.g. a particle system feeding a chemistry
 * vessel) composable without ad hoc cross-references.
 *
 * Systems declare their `reads`/`writes` component sets up front. The
 * scheduler orders systems so that a system never runs before another system
 * that writes a component it reads (a topological sort over that
 * dependency), and throws at registration time if two systems both write the
 * same component without an explicit `after` hint resolving the order —
 * "fails loudly on ambiguity" (§4.3), just resolved via declared conflicts
 * plus explicit hints rather than automatic code analysis.
 */

export type EntityId = number;

export interface System<TWorld> {
  readonly name: string;
  readonly reads: readonly string[];
  readonly writes: readonly string[];
  /** Names of systems that must run before this one, breaking ties when write sets don't already imply an order. */
  readonly after?: readonly string[];
  readonly run: (world: TWorld, dt: number) => void;
}

export class World {
  private nextId: EntityId = 1;
  private readonly alive = new Set<EntityId>();
  private readonly components = new Map<string, Map<EntityId, unknown>>();

  spawn(): EntityId {
    const id = this.nextId++;
    this.alive.add(id);
    return id;
  }

  destroy(id: EntityId): void {
    this.alive.delete(id);
    for (const store of this.components.values()) store.delete(id);
  }

  isAlive(id: EntityId): boolean {
    return this.alive.has(id);
  }

  set<T>(id: EntityId, component: string, value: T): void {
    let store = this.components.get(component);
    if (!store) {
      store = new Map();
      this.components.set(component, store);
    }
    store.set(id, value);
  }

  get<T>(id: EntityId, component: string): T | undefined {
    return this.components.get(component)?.get(id) as T | undefined;
  }

  has(id: EntityId, component: string): boolean {
    return this.components.get(component)?.has(id) ?? false;
  }

  remove(id: EntityId, component: string): void {
    this.components.get(component)?.delete(id);
  }

  /** Entities that have every component in `names`. Order follows the first component's insertion order. */
  *query(names: readonly string[]): Generator<EntityId> {
    if (names.length === 0) return;
    const first = this.components.get(names[0] as string);
    if (!first) return;
    outer: for (const id of first.keys()) {
      if (!this.alive.has(id)) continue;
      for (let i = 1; i < names.length; i++) {
        if (!this.components.get(names[i] as string)?.has(id)) continue outer;
      }
      yield id;
    }
  }

  count(component: string): number {
    return this.components.get(component)?.size ?? 0;
  }

  entities(): readonly EntityId[] {
    return [...this.alive];
  }
}

/** Topologically orders systems by declared write/read conflicts + explicit `after` hints. Throws on unresolved conflicts. */
export function scheduleSystems<TWorld>(systems: readonly System<TWorld>[]): System<TWorld>[] {
  const byName = new Map(systems.map((s) => [s.name, s]));
  const edges = new Map<string, Set<string>>(); // name -> must-run-after these names
  for (const s of systems) edges.set(s.name, new Set(s.after ?? []));

  // Any system reading a component another system writes must run after the writer.
  for (const reader of systems) {
    for (const writer of systems) {
      if (reader === writer) continue;
      const conflict = reader.reads.some((c) => writer.writes.includes(c));
      if (conflict) edges.get(reader.name)?.add(writer.name);
    }
  }

  // Two systems writing the same component with no explicit order is ambiguous — refuse to guess.
  for (const a of systems) {
    for (const b of systems) {
      if (a === b) continue;
      const bothWrite = a.writes.some((c) => b.writes.includes(c));
      const ordered = (a.after ?? []).includes(b.name) || (b.after ?? []).includes(a.name);
      if (bothWrite && !ordered) {
        throw new Error(
          `scheduleSystems: "${a.name}" and "${b.name}" both write a shared component with no declared order. ` +
            `Add "after" to resolve the conflict explicitly.`,
        );
      }
    }
  }

  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: System<TWorld>[] = [];

  function visit(name: string): void {
    if (visited.has(name)) return;
    if (visiting.has(name)) {
      throw new Error(`scheduleSystems: circular dependency detected involving "${name}".`);
    }
    visiting.add(name);
    for (const dep of edges.get(name) ?? []) {
      if (byName.has(dep)) visit(dep);
    }
    visiting.delete(name);
    visited.add(name);
    const system = byName.get(name);
    if (system) ordered.push(system);
  }

  for (const s of systems) visit(s.name);
  return ordered;
}
