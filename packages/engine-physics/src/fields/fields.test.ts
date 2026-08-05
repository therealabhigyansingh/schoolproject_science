import { vec2 } from '@sci/core-math';
import { describe, expect, it } from 'vitest';
import { barMagnet, currentLoop, fieldAt, solenoid, straightWire } from './sources.js';
import { type Bounds, compassAngleDeg, fieldMagnitude, traceFieldLine, traceStreamline } from './streamlines.js';

const BOUNDS: Bounds = { minX: -200, minY: -200, maxX: 200, maxY: 200 };

describe('straight conductor — right-hand thumb rule (NCERT §12.2.1)', () => {
  const wire = straightWire({ position: vec2(0, 0), current: 1 });

  it('gives a field perpendicular to the radius everywhere', () => {
    for (const p of [vec2(20, 0), vec2(0, 20), vec2(-35, 12), vec2(9, -40)]) {
      const b = fieldAt(wire, p);
      const radial = p.x * b.x + p.y * b.y; // dot product with the radius vector
      expect(Math.abs(radial)).toBeLessThan(1e-12);
    }
  });

  it('circulates ANTICLOCKWISE ON SCREEN for a current out of the page', () => {
    // Screen coords, +y down. Anticlockwise as drawn means: on the right of the
    // wire the field points up (-y); below the wire it points right (+x).
    // Getting this backwards would teach the thumb rule inverted, so it is
    // asserted directly rather than left to a magnitude check.
    const right = fieldAt(wire, vec2(20, 0));
    expect(right.y).toBeLessThan(0);
    expect(Math.abs(right.x)).toBeLessThan(1e-12);

    const below = fieldAt(wire, vec2(0, 20));
    expect(below.x).toBeGreaterThan(0);
    expect(Math.abs(below.y)).toBeLessThan(1e-12);
  });

  it('reverses when the current reverses', () => {
    const into = straightWire({ position: vec2(0, 0), current: -1 });
    const out = fieldAt(wire, vec2(20, 0));
    const back = fieldAt(into, vec2(20, 0));
    expect(back.x).toBeCloseTo(-out.x);
    expect(back.y).toBeCloseTo(-out.y);
  });

  it('falls off as 1/r', () => {
    const near = fieldMagnitude(wire, vec2(20, 0));
    const far = fieldMagnitude(wire, vec2(40, 0));
    expect(near / far).toBeCloseTo(2, 5);
  });

  it('grows in proportion to the current', () => {
    const doubled = straightWire({ position: vec2(0, 0), current: 2 });
    expect(fieldMagnitude(doubled, vec2(20, 0))).toBeCloseTo(fieldMagnitude(wire, vec2(20, 0)) * 2);
  });

  it('traces closed circular field lines at constant radius', () => {
    const seed = vec2(40, 0);
    const line = traceStreamline(wire, seed, { bounds: BOUNDS, stepLength: 2, maxSteps: 400 });
    expect(line.length).toBeGreaterThan(20);
    for (const p of line) {
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(40, 0);
    }
    // It came back to where it started rather than running out of steps.
    const head = line[line.length - 1];
    expect(Math.hypot((head?.x ?? 0) - seed.x, (head?.y ?? 0) - seed.y)).toBeLessThan(4);
  });
});

describe('bar magnet (NCERT Fig 12.4)', () => {
  const magnet = barMagnet({ centre: vec2(0, 0), length: 60, strength: 1 });

  it('points away from the north pole and towards the south pole', () => {
    // North is at +x by construction.
    const beyondNorth = fieldAt(magnet, vec2(60, 0));
    expect(beyondNorth.x).toBeGreaterThan(0);

    const beyondSouth = fieldAt(magnet, vec2(-60, 0));
    expect(beyondSouth.x).toBeGreaterThan(0); // still pointing towards the magnet, i.e. into south
  });

  it('runs from north to south outside the magnet', () => {
    // A point off-axis: the field should have a component pointing back
    // towards the south (-x) side once clear of the magnet body.
    const above = fieldAt(magnet, vec2(0, 80));
    expect(above.x).toBeLessThan(0);
  });

  it('is symmetric about the axis', () => {
    const above = fieldAt(magnet, vec2(20, 50));
    const below = fieldAt(magnet, vec2(20, -50));
    expect(below.x).toBeCloseTo(above.x);
    expect(below.y).toBeCloseTo(-above.y);
  });

  it('reverses everywhere when the poles are swapped', () => {
    const flipped = barMagnet({ centre: vec2(0, 0), length: 60, strength: 1, reversed: true });
    for (const p of [vec2(70, 0), vec2(0, 60), vec2(-40, -30)]) {
      const a = fieldAt(magnet, p);
      const b = fieldAt(flipped, p);
      expect(b.x).toBeCloseTo(-a.x);
      expect(b.y).toBeCloseTo(-a.y);
    }
  });

  it('weakens with distance', () => {
    let previous = Number.POSITIVE_INFINITY;
    for (const d of [50, 80, 120, 200]) {
      const magnitude = fieldMagnitude(magnet, vec2(d, 0));
      expect(magnitude).toBeLessThan(previous);
      previous = magnitude;
    }
  });

  it('traces field lines that leave the north pole and return to the south', () => {
    const line = traceFieldLine(magnet, vec2(0, 45), { bounds: BOUNDS, stepLength: 3, maxSteps: 300 });
    expect(line.length).toBeGreaterThan(10);
    const start = line[0];
    const end = line[line.length - 1];
    // The traced line runs in the field direction: it ends nearer south (-x)
    // than it starts, having come over the top of the magnet.
    expect((end?.x ?? 0)).toBeLessThan(start?.x ?? 0);
  });
});

describe('circular loop (NCERT §12.2.3)', () => {
  const loop = currentLoop({ centre: vec2(0, 0), radius: 40, current: 1 });

  it('gives a field along the axis at the centre', () => {
    const centre = fieldAt(loop, vec2(0, 0));
    // Perpendicular to the plane of the loop, i.e. along the drawn axis (x).
    expect(Math.abs(centre.x)).toBeGreaterThan(0);
    expect(Math.abs(centre.y)).toBeLessThan(1e-12);
  });

  it('reinforces at the centre: both crossings push the same way', () => {
    const single = straightWire({ position: vec2(0, -40), current: 1 });
    const both = Math.abs(fieldAt(loop, vec2(0, 0)).x);
    const one = Math.abs(fieldAt(single, vec2(0, 0)).x);
    expect(both).toBeCloseTo(one * 2);
  });

  it('reverses with the current direction', () => {
    const reversed = currentLoop({ centre: vec2(0, 0), radius: 40, current: -1 });
    expect(fieldAt(reversed, vec2(0, 0)).x).toBeCloseTo(-fieldAt(loop, vec2(0, 0)).x);
  });
});

describe('solenoid (NCERT §12.2.4)', () => {
  const coil = solenoid({ centre: vec2(0, 0), length: 160, radius: 30, turns: 8, current: 1 });

  it('produces a nearly uniform axial field inside', () => {
    const samples = [-40, -20, 0, 20, 40].map((x) => fieldAt(coil, vec2(x, 0)));
    for (const b of samples) {
      expect(Math.abs(b.y)).toBeLessThan(Math.abs(b.x) * 0.05); // essentially axial
    }
    const magnitudes = samples.map((b) => Math.hypot(b.x, b.y));
    const min = Math.min(...magnitudes);
    const max = Math.max(...magnitudes);
    expect((max - min) / max).toBeLessThan(0.25); // "nearly uniform"
  });

  it('is much stronger inside than outside — the point of a solenoid', () => {
    const inside = fieldMagnitude(coil, vec2(0, 0));
    const outside = fieldMagnitude(coil, vec2(0, 120));
    expect(inside).toBeGreaterThan(outside * 5);
  });

  it('gets stronger as turns are added, like a real electromagnet', () => {
    let previous = 0;
    for (const turns of [2, 4, 8, 16]) {
      const strength = fieldMagnitude(solenoid({ centre: vec2(0, 0), length: 160, radius: 30, turns, current: 1 }), vec2(0, 0));
      expect(strength).toBeGreaterThan(previous);
      previous = strength;
    }
  });

  it('gets stronger with more current', () => {
    const strong = solenoid({ centre: vec2(0, 0), length: 160, radius: 30, turns: 8, current: 3 });
    expect(fieldMagnitude(strong, vec2(0, 0))).toBeCloseTo(fieldMagnitude(coil, vec2(0, 0)) * 3);
  });

  it('behaves like a bar magnet outside: axial field beyond each end', () => {
    const beyondEnd = fieldAt(coil, vec2(140, 0));
    expect(Math.abs(beyondEnd.y)).toBeLessThan(Math.abs(beyondEnd.x));
  });
});

describe('compass probe', () => {
  const wire = straightWire({ position: vec2(0, 0), current: 1 });

  it('agrees with the field the lines are traced from', () => {
    const p = vec2(35, 20);
    const b = fieldAt(wire, p);
    const expected = (Math.atan2(b.y, b.x) * 180) / Math.PI;
    expect(compassAngleDeg(wire, p)).toBeCloseTo(expected);
  });

  it('flips through 180 degrees when the current reverses', () => {
    const into = straightWire({ position: vec2(0, 0), current: -1 });
    const a = compassAngleDeg(wire, vec2(30, 0)) as number;
    const b = compassAngleDeg(into, vec2(30, 0)) as number;
    expect(Math.abs(Math.abs(a - b) - 180)).toBeLessThan(1e-6);
  });

  it('returns null where there is no field to align with', () => {
    expect(compassAngleDeg([], vec2(10, 10))).toBeNull();
  });
});

describe('streamline tracing — robustness', () => {
  const magnet = barMagnet({ centre: vec2(0, 0), length: 60 });

  it('never emits a non-finite point, from any seed', () => {
    for (let x = -180; x <= 180; x += 37) {
      for (let y = -180; y <= 180; y += 41) {
        const line = traceFieldLine(magnet, vec2(x, y), { bounds: BOUNDS, stepLength: 4 });
        for (const p of line) {
          expect(Number.isFinite(p.x)).toBe(true);
          expect(Number.isFinite(p.y)).toBe(true);
        }
      }
    }
  });

  it('returns nothing for a seed inside the source core', () => {
    expect(traceStreamline(magnet, vec2(30, 0), { bounds: BOUNDS })).toHaveLength(0);
  });

  it('returns nothing for a seed outside the bounds', () => {
    expect(traceStreamline(magnet, vec2(1000, 1000), { bounds: BOUNDS })).toHaveLength(0);
  });

  it('respects the step budget', () => {
    const line = traceStreamline(magnet, vec2(0, 70), { bounds: BOUNDS, stepLength: 1, maxSteps: 25 });
    expect(line.length).toBeLessThanOrEqual(26); // seed + at most maxSteps points
  });

  it('is deterministic: the same seed always traces the same line', () => {
    const a = traceFieldLine(magnet, vec2(0, 55), { bounds: BOUNDS, stepLength: 3 });
    const b = traceFieldLine(magnet, vec2(0, 55), { bounds: BOUNDS, stepLength: 3 });
    expect(a).toEqual(b);
  });
});
