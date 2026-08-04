import { Prng } from '@sci/core-math';
import { describe, expect, it } from 'vitest';
import { lensFocalLength, lensImage, lensPower } from './lens.js';

describe('lensFocalLength (New Cartesian convention)', () => {
  it('is positive for convex lenses', () => {
    expect(lensFocalLength('convex', 20)).toBe(20);
  });
  it('is negative for concave lenses', () => {
    expect(lensFocalLength('concave', 20)).toBe(-20);
  });
});

describe('lensImage — convex lens, textbook worked examples (NCERT Ch 9)', () => {
  const f = lensFocalLength('convex', 15);

  it('object beyond 2F1: real, inverted, diminished, image between F2 and 2F2', () => {
    const result = lensImage(-45, f, 4);
    expect(result.v).toBeCloseTo(22.5);
    expect(result.m).toBeCloseTo(-0.5);
    expect(result.real).toBe(true);
    expect(result.sizeRelation).toBe('diminished');
  });

  it('object at 2F1: real, inverted, same size, image at 2F2', () => {
    const result = lensImage(-30, f, 4);
    expect(result.v).toBeCloseTo(30);
    expect(result.m).toBeCloseTo(-1);
    expect(result.sizeRelation).toBe('same-size');
  });

  it('object between F1 and optical centre: virtual, erect, magnified, same side as object', () => {
    const result = lensImage(-10, f, 4);
    expect(result.v).toBeCloseTo(-30);
    expect(result.m).toBeCloseTo(3);
    expect(result.real).toBe(false);
    expect(result.erect).toBe(true);
  });

  it('object at F1: image at infinity', () => {
    const result = lensImage(-15, f, 4);
    expect(result.atInfinity).toBe(true);
  });
});

describe('lensImage — concave lens: always virtual, erect, diminished', () => {
  const f = lensFocalLength('concave', 15);
  it.each([-5, -20, -60, -300])('holds for object distance u=%d', (u) => {
    const result = lensImage(u, f, 4);
    expect(result.real).toBe(false);
    expect(result.erect).toBe(true);
    expect(result.sizeRelation === 'diminished' || result.sizeRelation === 'same-size').toBe(true);
  });
});

describe('lensPower', () => {
  it('is the reciprocal of focal length in metres', () => {
    expect(lensPower(0.5)).toBeCloseTo(2);
    expect(lensPower(-0.25)).toBeCloseTo(-4);
  });
});

describe('lensImage property: the lens formula holds for randomised valid configurations', () => {
  it('1/v - 1/u = 1/f for many random (convex) object positions', () => {
    const rng = new Prng(99);
    const f = lensFocalLength('convex', 15);
    for (let i = 0; i < 200; i++) {
      const u = -rng.range(0.5, 200);
      if (Math.abs(u - f) < 1e-6) continue;
      const result = lensImage(u, f, 5);
      if (!result.atInfinity) {
        expect(1 / result.v - 1 / u).toBeCloseTo(1 / f, 6);
        expect(result.m).toBeCloseTo(result.v / u, 6);
      }
    }
  });
});
