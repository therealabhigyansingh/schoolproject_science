import { Prng } from '@sci/core-math';
import { describe, expect, it } from 'vitest';
import { lensFocalLength, lensImage } from './lens.js';
import { buildLensPrincipalRays } from './rays.js';

function last<T>(arr: readonly T[]): T {
  const item = arr[arr.length - 1];
  if (item === undefined) throw new Error('empty array');
  return item;
}

describe('buildLensPrincipalRays: geometric consistency with the thin-lens formula', () => {
  it('all three real-image rays terminate exactly at the computed image point (convex, object beyond 2F1)', () => {
    const f = lensFocalLength('convex', 15);
    const u = -45;
    const h = 4;
    const result = lensImage(u, f, h);
    const rays = buildLensPrincipalRays({
      objectHeight: h,
      u,
      f,
      v: result.v,
      imageHeight: result.imageHeight,
      atInfinity: result.atInfinity,
      real: result.real,
    });

    expect(rays).toHaveLength(3);
    for (const ray of rays) {
      const endpoint = last(ray.points);
      expect(endpoint.x).toBeCloseTo(result.v, 6);
      expect(endpoint.y).toBeCloseTo(result.imageHeight, 6);
    }
  });

  it('produces a dashed virtual-extension ray for a concave lens (always virtual)', () => {
    const f = lensFocalLength('concave', 15);
    const u = -20;
    const h = 4;
    const result = lensImage(u, f, h);
    const rays = buildLensPrincipalRays({
      objectHeight: h,
      u,
      f,
      v: result.v,
      imageHeight: result.imageHeight,
      atInfinity: result.atInfinity,
      real: result.real,
    });

    const virtualRays = rays.filter((r) => r.virtual);
    expect(virtualRays.length).toBeGreaterThan(0);
    for (const ray of virtualRays) {
      const endpoint = last(ray.points);
      expect(endpoint.x).toBeCloseTo(result.v, 6);
      expect(endpoint.y).toBeCloseTo(result.imageHeight, 6);
    }

    // Solid portions must continue forward (positive x) — light transmits through a lens, never reverses.
    const solidRays = rays.filter((r) => !r.virtual);
    for (const ray of solidRays) {
      for (const point of ray.points.slice(1)) {
        expect(point.x).toBeGreaterThanOrEqual(-1e-6);
      }
    }
  });

  it('property: for many random convex-lens configurations, every ray converges on the predicted image point', () => {
    const rng = new Prng(11);
    const f = lensFocalLength('convex', 15);
    for (let i = 0; i < 100; i++) {
      const u = -rng.range(0.5, 100);
      if (Math.abs(u - f) < 0.5) continue; // skip near the atInfinity singularity
      const h = rng.range(1, 6);
      const result = lensImage(u, f, h);
      if (result.atInfinity) continue;

      const rays = buildLensPrincipalRays({
        objectHeight: h,
        u,
        f,
        v: result.v,
        imageHeight: result.imageHeight,
        atInfinity: false,
        real: result.real,
      });

      const converging = result.real ? rays : rays.filter((r) => r.virtual);
      expect(converging.length).toBeGreaterThan(0);
      for (const ray of converging) {
        const endpoint = last(ray.points);
        expect(endpoint.x).toBeCloseTo(result.v, 4);
        expect(endpoint.y).toBeCloseTo(result.imageHeight, 4);
      }
    }
  });

  it('property: for many random concave-lens configurations (always virtual), every ray converges on the predicted image point', () => {
    const rng = new Prng(23);
    const f = lensFocalLength('concave', 15);
    for (let i = 0; i < 100; i++) {
      const u = -rng.range(0.5, 100);
      const h = rng.range(1, 6);
      const result = lensImage(u, f, h);
      expect(result.real).toBe(false);

      const rays = buildLensPrincipalRays({
        objectHeight: h,
        u,
        f,
        v: result.v,
        imageHeight: result.imageHeight,
        atInfinity: false,
        real: false,
      });

      const virtualRays = rays.filter((r) => r.virtual);
      expect(virtualRays.length).toBeGreaterThan(0);
      for (const ray of virtualRays) {
        const endpoint = last(ray.points);
        expect(endpoint.x).toBeCloseTo(result.v, 4);
        expect(endpoint.y).toBeCloseTo(result.imageHeight, 4);
      }
    }
  });
});
