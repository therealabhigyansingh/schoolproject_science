import { type Vec2, vec2 } from '@sci/core-math';
import { type Bounds, type FieldElement, barMagnet, currentLoop, solenoid, straightWire } from '@sci/engine-physics';
import type { FieldSourceKind } from './config.js';

export const STAGE = { viewBoxWidth: 440, viewBoxHeight: 300 };
export const CENTRE: Vec2 = vec2(STAGE.viewBoxWidth / 2, STAGE.viewBoxHeight / 2);

/** Trace a little beyond the visible stage so lines leave the frame cleanly rather than stopping at the edge. */
export const TRACE_BOUNDS: Bounds = { minX: -60, minY: -60, maxX: STAGE.viewBoxWidth + 60, maxY: STAGE.viewBoxHeight + 60 };

export const MAGNET = { length: 110, bodyHeight: 34 };
export const LOOP = { radius: 62 };
export const SOLENOID = { length: 190, radius: 34 };

export interface SourceParams {
  readonly current: number;
  readonly turns: number;
  readonly reversed: boolean;
}

/**
 * Builds the field elements for a source kind. This is the only place a
 * template concept ("bar magnet") becomes physics ("two poles") — the source
 * builders in `@sci/engine-physics` know nothing about the stage, and the
 * simulation knows nothing about pole positions.
 */
export function elementsFor(kind: FieldSourceKind, params: SourceParams): FieldElement[] {
  const sign = params.reversed ? -1 : 1;
  switch (kind) {
    case 'bar-magnet':
      return barMagnet({ centre: CENTRE, length: MAGNET.length, strength: 1, reversed: params.reversed });
    case 'straight-wire':
      return straightWire({ position: CENTRE, current: sign * params.current });
    case 'loop':
      return currentLoop({ centre: CENTRE, radius: LOOP.radius, current: sign * params.current });
    case 'solenoid':
      return solenoid({
        centre: CENTRE,
        length: SOLENOID.length,
        radius: SOLENOID.radius,
        turns: params.turns,
        current: sign * params.current,
      });
  }
}

/**
 * Seed points for field-line tracing, chosen per source so the resulting
 * family looks like the textbook figure.
 *
 * Seeding is the one part of field-line drawing with no principled answer —
 * any seed gives a valid line, but only a well-spread set gives a readable
 * picture. These are tuned by eye, which is why they live here as layout data
 * rather than in the physics.
 */
export function seedsFor(kind: FieldSourceKind): Vec2[] {
  switch (kind) {
    case 'bar-magnet': {
      // A ring of seeds around the north pole: every line leaves N, so this
      // catches the whole family exactly once.
      const north = vec2(CENTRE.x + MAGNET.length / 2, CENTRE.y);
      return ringAround(north, 11, 14);
    }
    case 'straight-wire':
      // Concentric circles at increasing radius.
      return [22, 38, 58, 82, 110].map((r) => vec2(CENTRE.x + r, CENTRE.y));
    case 'loop': {
      // Around each crossing, plus a couple far out for the dipole-like tail.
      const top = vec2(CENTRE.x, CENTRE.y - LOOP.radius);
      const bottom = vec2(CENTRE.x, CENTRE.y + LOOP.radius);
      return [...ringAround(top, 6, 12), ...ringAround(bottom, 6, 12), vec2(CENTRE.x + 130, CENTRE.y), vec2(CENTRE.x - 130, CENTRE.y)];
    }
    case 'solenoid': {
      // Along the axis inside (these run out of one end and back to the other)
      // plus a few outside to show the return path.
      const inside = [-0.5, -0.2, 0, 0.2, 0.5].map((t) => vec2(CENTRE.x + t * SOLENOID.length * 0.5, CENTRE.y));
      const outside = [70, 100].flatMap((dy) => [vec2(CENTRE.x, CENTRE.y - dy), vec2(CENTRE.x, CENTRE.y + dy)]);
      return [...inside, ...outside];
    }
  }
}

function ringAround(centre: Vec2, count: number, radius: number): Vec2[] {
  const seeds: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    seeds.push(vec2(centre.x + Math.cos(angle) * radius, centre.y + Math.sin(angle) * radius));
  }
  return seeds;
}

/** Default compass position per source — somewhere the field is strong enough to read. */
export function defaultCompassPosition(kind: FieldSourceKind): Vec2 {
  switch (kind) {
    case 'bar-magnet':
      return vec2(CENTRE.x, CENTRE.y - 80);
    case 'straight-wire':
      return vec2(CENTRE.x + 70, CENTRE.y);
    case 'loop':
      return vec2(CENTRE.x + 110, CENTRE.y);
    case 'solenoid':
      return vec2(CENTRE.x, CENTRE.y - 80);
  }
}
