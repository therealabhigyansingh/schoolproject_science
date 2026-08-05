/**
 * Seeded PRNG. This is the ONLY sanctioned source of randomness anywhere in
 * the simulation platform — `Math.random()` is banned inside packages/ and
 * sims/ by the `no-restricted-properties` ESLint rule (see eslint.config.js).
 *
 * Determinism contract (PLAN.md §4.2): same seed + same step sequence must
 * produce bit-identical output. mulberry32 is used for its combination of
 * speed, a full 2^32 period, and good enough statistical quality for visual
 * simulation (it is not cryptographic — never use it for anything security
 * sensitive).
 */
export class Prng {
  private state: number;

  constructor(seed: number) {
    // Force to an unsigned 32-bit integer so any finite seed is accepted.
    this.state = seed >>> 0;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    this.state |= 0;
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns an integer in [min, max] inclusive. */
  intRange(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Standard-normal sample via Box-Muller, using two draws of this stream. */
  gaussian(mean = 0, stdDev = 1): number {
    const u1 = Math.max(this.next(), 1e-12);
    const u2 = this.next();
    const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + z0 * stdDev;
  }

  /** Picks a uniformly random element from a non-empty array. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('Prng.pick: cannot pick from an empty array');
    }
    const item = items[this.intRange(0, items.length - 1)];
    return item as T;
  }

  /** Deterministic in-place Fisher-Yates shuffle; returns the same array. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.intRange(0, i);
      const a = items[i] as T;
      const b = items[j] as T;
      items[i] = b;
      items[j] = a;
    }
    return items;
  }

  /** Returns true with the given probability (default 0.5). */
  chance(probability = 0.5): boolean {
    return this.next() < probability;
  }

  /**
   * Restarts this stream from `seed`, **in place**.
   *
   * Prefer this over building a replacement `Prng` when anything already holds
   * a reference to this one (a `ParticleSystem`, a behaviour, a subsystem).
   * Swapping the object out instead leaves those holders drawing from the old,
   * un-reset stream — a silent determinism break that nothing type-checks and
   * no single-run test can see. See `SimulationEngine.reset()`.
   */
  reseed(seed: number | string): void {
    this.state = seedToInt(seed);
  }

  /** Snapshot the internal state so it can be restored later (e.g. rewind). */
  getState(): number {
    return this.state;
  }

  setState(state: number): void {
    this.state = state >>> 0;
  }

  /** Spawns an independent, deterministic child stream from this one. */
  fork(): Prng {
    return new Prng((this.next() * 4294967296) >>> 0);
  }
}

/** Hashes a string seed into a 32-bit integer (xfnv1a). Deterministic across platforms. */
export function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Normalises either seed form to the unsigned 32-bit integer the generator uses. */
export function seedToInt(seed: number | string): number {
  return (typeof seed === 'string' ? hashSeed(seed) : seed) >>> 0;
}

export function createPrng(seed: number | string): Prng {
  return new Prng(seedToInt(seed));
}
