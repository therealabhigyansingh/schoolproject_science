import { describe, expect, it } from 'vitest';
import { Prng, createPrng, hashSeed } from './prng.js';

describe('Prng determinism (PLAN.md §4.2)', () => {
  it('produces bit-identical sequences for the same numeric seed', () => {
    const a = new Prng(12345);
    const b = new Prng(12345);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = new Prng(1);
    const b = new Prng(2);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it('stays within [0, 1)', () => {
    const rng = new Prng(999);
    for (let i = 0; i < 10000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('string seeds hash deterministically via createPrng', () => {
    const a = createPrng('concave-mirror-pilot');
    const b = createPrng('concave-mirror-pilot');
    expect(a.next()).toBe(b.next());
  });

  it('hashSeed is a pure function of its input', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).not.toBe(hashSeed('abd'));
  });

  it('getState/setState allows exact rewind', () => {
    const rng = new Prng(42);
    rng.next();
    rng.next();
    const snapshot = rng.getState();
    const a = rng.next();
    rng.setState(snapshot);
    const b = rng.next();
    expect(a).toBe(b);
  });

  it('fork produces an independent, deterministic child stream', () => {
    const parent1 = new Prng(7);
    const child1 = parent1.fork();

    const parent2 = new Prng(7);
    const child2 = parent2.fork();

    expect(child1.next()).toBe(child2.next());
  });

  it('shuffle is deterministic for a given seed', () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    const a = new Prng(5).shuffle([...items]);
    const b = new Prng(5).shuffle([...items]);
    expect(a).toEqual(b);
    expect(a).not.toEqual(items); // sanity: it actually shuffled
  });
});
