import { Prng } from '@sci/core-math';
import { describe, expect, it } from 'vitest';
import { mirrorFocalLength, mirrorImage } from './mirror.js';
import { buildMirrorPrincipalRays } from './rays.js';

function last<T>(arr: readonly T[]): T {
  const item = arr[arr.length - 1];
  if (item === undefined) throw new Error('empty array');
  return item;
}

describe('buildMirrorPrincipalRays: geometric consistency with the mirror formula', () => {
  it('all three real-image rays terminate exactly at the computed image point (concave, object beyond C)', () => {
    const f = mirrorFocalLength('concave', 15);
    const u = -45;
    const h = 4;
    const result = mirrorImage(u, f, h);
    const rays = buildMirrorPrincipalRays({
      objectHeight: h,
      u,
      f,
      v: result.v,
      imageHeight: result.imageHeight,
      atInfinity: result.atInfinity,
      real: result.real,
    });

    expect(rays).toHaveLength(3); // no virtual-extension rays for a real image
    for (const ray of rays) {
      const endpoint = last(ray.points);
      expect(endpoint.x).toBeCloseTo(result.v, 6);
      expect(endpoint.y).toBeCloseTo(result.imageHeight, 6);
    }
  });

  it('produces a dashed virtual-extension ray reaching the image point behind the mirror (object within F)', () => {
    const f = mirrorFocalLength('concave', 15);
    const u = -10;
    const h = 4;
    const result = mirrorImage(u, f, h);
    const rays = buildMirrorPrincipalRays({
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

    // Solid portions must retreat AWAY from the mirror (negative x), never cross behind it.
    const solidRays = rays.filter((r) => !r.virtual);
    for (const ray of solidRays) {
      for (const point of ray.points) {
        expect(point.x).toBeLessThanOrEqual(1e-6);
      }
    }
  });

  it('property: for many random concave configurations, every ray converges on the image point predicted by the mirror formula', () => {
    const rng = new Prng(7);
    const f = mirrorFocalLength('concave', 15);
    for (let i = 0; i < 100; i++) {
      const u = -rng.range(0.5, 100);
      if (Math.abs(u - f) < 0.5) continue; // skip near the atInfinity singularity
      const h = rng.range(1, 6);
      const result = mirrorImage(u, f, h);
      if (result.atInfinity) continue;

      const rays = buildMirrorPrincipalRays({
        objectHeight: h,
        u,
        f,
        v: result.v,
        imageHeight: result.imageHeight,
        atInfinity: false,
        real: result.real,
      });

      // For a real image, every solid ray converges on it directly. For a
      // virtual image, only the dashed backward-extension converges on it —
      // the solid (physically travelling) portion retreats away from it.
      const converging = result.real ? rays : rays.filter((r) => r.virtual);
      expect(converging.length).toBeGreaterThan(0);
      for (const ray of converging) {
        const endpoint = last(ray.points);
        expect(endpoint.x).toBeCloseTo(result.v, 4);
        expect(endpoint.y).toBeCloseTo(result.imageHeight, 4);
      }
    }
  });
});
