import { Prng } from '@sci/core-math';
import { describe, expect, it } from 'vitest';
import { mirrorFocalLength, mirrorImage } from './mirror.js';

describe('mirrorFocalLength (New Cartesian convention)', () => {
  it('is negative for concave mirrors', () => {
    expect(mirrorFocalLength('concave', 15)).toBe(-15);
  });
  it('is positive for convex mirrors', () => {
    expect(mirrorFocalLength('convex', 15)).toBe(15);
  });
});

describe('mirrorImage — concave mirror, textbook worked examples (NCERT Ch 9)', () => {
  const f = mirrorFocalLength('concave', 15);

  it('object at C (2f): real, inverted, same size, image at C', () => {
    const result = mirrorImage(-30, f, 4);
    expect(result.v).toBeCloseTo(-30);
    expect(result.m).toBeCloseTo(-1);
    expect(result.real).toBe(true);
    expect(result.erect).toBe(false);
    expect(result.sizeRelation).toBe('same-size');
  });

  it('object beyond C: real, inverted, diminished, image between F and C', () => {
    const result = mirrorImage(-45, f, 4);
    expect(result.v).toBeCloseTo(-22.5);
    expect(result.m).toBeCloseTo(-0.5);
    expect(result.real).toBe(true);
    expect(result.sizeRelation).toBe('diminished');
  });

  it('object between F and C: real, inverted, magnified, image beyond C', () => {
    const result = mirrorImage(-20, f, 4);
    expect(result.v).toBeCloseTo(-60);
    expect(result.m).toBeCloseTo(-3);
    expect(result.real).toBe(true);
    expect(result.sizeRelation).toBe('magnified');
  });

  it('object between P and F: virtual, erect, magnified, behind the mirror', () => {
    const result = mirrorImage(-10, f, 4);
    expect(result.v).toBeCloseTo(30);
    expect(result.m).toBeCloseTo(3);
    expect(result.real).toBe(false);
    expect(result.erect).toBe(true);
    expect(result.sizeRelation).toBe('magnified');
  });

  it('object at F: image at infinity', () => {
    const result = mirrorImage(-15, f, 4);
    expect(result.atInfinity).toBe(true);
  });
});

describe('mirrorImage — convex mirror: always virtual, erect, diminished', () => {
  const f = mirrorFocalLength('convex', 15);

  it.each([-5, -10, -30, -60, -200])('holds for object distance u=%d', (u) => {
    const result = mirrorImage(u, f, 4);
    expect(result.real).toBe(false);
    expect(result.erect).toBe(true);
    expect(result.sizeRelation === 'diminished' || result.sizeRelation === 'same-size').toBe(true);
    expect(result.v).toBeGreaterThan(0);
    expect(result.v).toBeLessThan(15); // image always between P and F for a convex mirror
  });
});

describe('mirrorImage property: the mirror formula holds for randomised valid configurations', () => {
  it('1/v + 1/u = 1/f for many random (concave) object positions', () => {
    const rng = new Prng(2024);
    const f = mirrorFocalLength('concave', 15);
    for (let i = 0; i < 200; i++) {
      const u = -rng.range(0.5, 200); // object always in front, excluding the pole
      if (Math.abs(u - f) < 1e-6) continue; // skip the atInfinity singularity
      const result = mirrorImage(u, f, 5);
      if (!result.atInfinity) {
        expect(1 / result.v + 1 / u).toBeCloseTo(1 / f, 6);
        expect(result.m).toBeCloseTo(-result.v / u, 6);
      }
    }
  });
});
