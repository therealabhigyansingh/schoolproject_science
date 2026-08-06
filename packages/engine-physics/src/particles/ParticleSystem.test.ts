import { Prng } from '@sci/core-math';
import { describe, expect, it } from 'vitest';
import { brownianJitter, burstAbove, confineBox, drag, fadeOut, gravity, integrate, notTagged, onlyWhere, settleFloor, tagged } from './behaviours.js';
import { ParticleSystem } from './ParticleSystem.js';

describe('ParticleSystem determinism', () => {
  function runFallingParticle(seed: number, steps: number): { x: number; y: number } {
    const system = new ParticleSystem(new Prng(seed));
    system.spawn({ x: 0, y: 0, r: 1, fill: '#fff' });
    const behaviours = [gravity(50), brownianJitter(5), drag(0.2), integrate];
    for (let i = 0; i < steps; i++) system.step(1 / 60, behaviours);
    const [p] = system.all();
    return { x: p?.x ?? NaN, y: p?.y ?? NaN };
  }

  it('produces bit-identical trajectories for the same seed', () => {
    const a = runFallingParticle(42, 120);
    const b = runFallingParticle(42, 120);
    expect(a).toEqual(b);
  });

  it('produces different trajectories for different seeds (jitter is actually applied)', () => {
    const a = runFallingParticle(1, 120);
    const b = runFallingParticle(2, 120);
    expect(a).not.toEqual(b);
  });
});

describe('particle lifecycle', () => {
  it('removes particles once they exceed their lifetime', () => {
    const system = new ParticleSystem(new Prng(1));
    system.spawn({ x: 0, y: 0, r: 1, fill: '#fff', lifetime: 1 });
    expect(system.count).toBe(1);
    system.step(0.5, [integrate]);
    expect(system.count).toBe(1);
    system.step(0.6, [integrate]);
    expect(system.count).toBe(0);
  });

  it('toInstances mirrors particle count and fields', () => {
    const system = new ParticleSystem(new Prng(1));
    system.spawn({ x: 10, y: 20, r: 3, fill: '#abc', opacity: 0.5, shape: 'square' });
    const instances = system.toInstances();
    expect(instances).toEqual([{ x: 10, y: 20, r: 3, fill: '#abc', opacity: 0.5, shape: 'square' }]);
  });
});

describe('behaviours: settleFloor', () => {
  it('particles under gravity come to rest exactly at the floor and stop accelerating downward', () => {
    const system = new ParticleSystem(new Prng(5));
    system.spawn({ x: 0, y: 0, r: 1, fill: '#fff' });
    const behaviours = [gravity(200), settleFloor(50), integrate];
    for (let i = 0; i < 300; i++) system.step(1 / 60, behaviours);
    const [p] = system.all();
    expect(p?.y).toBeCloseTo(50, 5);
    expect(p?.vy).toBe(0);
  });
});

describe('behaviours: confineBox', () => {
  it('clamps a particle inside the bounds and cancels outward velocity', () => {
    const system = new ParticleSystem(new Prng(9));
    system.spawn({ x: 0, y: 0, r: 1, fill: '#fff', vx: 1000, vy: 0 });
    const bounds = { minX: -10, maxX: 10, minY: -10, maxY: 10 };
    const behaviours = [integrate, confineBox(bounds)];
    for (let i = 0; i < 30; i++) system.step(1 / 60, behaviours);
    const [p] = system.all();
    expect(p?.x).toBe(10);
    expect(p?.vx).toBe(0);
  });
});

describe('fadeOut', () => {
  const spawnMortal = (system: ParticleSystem, lifetime: number) =>
    system.spawn({ x: 0, y: 0, r: 1, fill: '#fff', opacity: 0.8, lifetime });

  it('holds full opacity for most of a particle`s life', () => {
    const system = new ParticleSystem(new Prng(1));
    const p = spawnMortal(system, 1);
    system.step(0.3, [fadeOut(0.4)]);
    expect(p.opacity).toBeCloseTo(0.8);
  });

  it('ramps to zero over the final fraction', () => {
    const system = new ParticleSystem(new Prng(1));
    const p = spawnMortal(system, 1);
    // 80% through: 20% of life remains, half of the 40% fade window.
    for (let i = 0; i < 8; i++) system.step(0.1, [fadeOut(0.4)]);
    expect(p.opacity).toBeGreaterThan(0);
    expect(p.opacity).toBeLessThan(0.8);
    expect(p.opacity).toBeCloseTo(0.8 * 0.5, 1);
  });

  it('never compounds: opacity is a function of age, not of last frame`s value', () => {
    const system = new ParticleSystem(new Prng(1));
    const p = spawnMortal(system, 10);
    for (let i = 0; i < 100; i++) system.step(1 / 60, [fadeOut(0.4)]);
    // Only ~17% through a 10s life, so still at full strength despite 100 steps.
    expect(p.opacity).toBeCloseTo(0.8);
  });

  it('leaves immortal particles alone', () => {
    const system = new ParticleSystem(new Prng(1));
    const p = system.spawn({ x: 0, y: 0, r: 1, fill: '#fff', opacity: 0.9 });
    for (let i = 0; i < 60; i++) system.step(1 / 60, [fadeOut(0.4)]);
    expect(p.opacity).toBe(0.9);
  });

  it('is nearly invisible by the time the particle is removed', () => {
    const system = new ParticleSystem(new Prng(1));
    const p = spawnMortal(system, 1);
    for (let i = 0; i < 59; i++) system.step(1 / 60, [fadeOut(0.4)]);
    expect(p.opacity).toBeLessThan(0.05);
  });
});

describe('bursting and tag filtering', () => {
  it('ends a rising particle at the surface instead of letting it sail on', () => {
    const system = new ParticleSystem(new Prng(1));
    system.spawn({ x: 0, y: 100, vy: -60, r: 2, fill: '#fff', tag: 'bubble' });
    const behaviours = [integrate, onlyWhere(tagged('bubble'), burstAbove(50))];

    for (let i = 0; i < 30; i++) system.step(1 / 60, behaviours);
    expect(system.count).toBe(1);
    expect((system.all()[0] as { y: number }).y).toBeGreaterThan(50);

    for (let i = 0; i < 60; i++) system.step(1 / 60, behaviours);
    expect(system.count).toBe(0); // burst at the surface, not still climbing
  });

  it('leaves particles the burst does not apply to alone', () => {
    const system = new ParticleSystem(new Prng(1));
    system.spawn({ x: 0, y: 100, vy: -60, r: 2, fill: '#fff', tag: 'bubble' });
    system.spawn({ x: 0, y: 100, vy: -60, r: 2, fill: '#fff', tag: 'steam' });
    const behaviours = [integrate, onlyWhere(tagged('bubble'), burstAbove(50))];
    for (let i = 0; i < 120; i++) system.step(1 / 60, behaviours);

    expect(system.count).toBe(1);
    expect((system.all()[0] as { tag: string }).tag).toBe('steam');
  });

  it('selects on any of several tags, so one force can drive two kinds', () => {
    const rises = tagged('bubble', 'steam');
    const sinks = notTagged('bubble', 'steam');
    const of = (tag: string) => ({ tag }) as Parameters<typeof rises>[0];

    expect(rises(of('bubble'))).toBe(true);
    expect(rises(of('steam'))).toBe(true);
    expect(rises(of('grain'))).toBe(false);
    expect(sinks(of('grain'))).toBe(true);
    expect(sinks(of('steam'))).toBe(false);
  });
});
