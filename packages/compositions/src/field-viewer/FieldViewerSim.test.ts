import { describe, expect, it } from 'vitest';
import type { FieldViewerConfig } from './config.js';
import { FieldViewerSim } from './FieldViewerSim.js';

const DT = 1 / 60;

function run(sim: FieldViewerSim, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(DT);
}

function lineCount(sim: FieldViewerSim): number {
  const group = sim.getScene(0).find((n) => n.id === 'field-lines') as { children: readonly unknown[] };
  return group.children.length;
}

function markers(sim: FieldViewerSim): readonly { x: number; y: number }[] {
  const layer = sim.getScene(0).find((n) => n.id === 'field-markers') as { particles: readonly { x: number; y: number }[] };
  return layer.particles;
}

function needleAngle(sim: FieldViewerSim): number | null {
  const group = sim.getScene(0).find((n) => n.id === 'field-compass') as { children: readonly { id: string; transform?: string }[] };
  const needle = group.children.find((c) => c.id === 'compass-needle');
  if (!needle?.transform) return null;
  const match = /rotate\(([-\d.]+)\)/.exec(needle.transform);
  return match ? Number(match[1]) : null;
}

const barMagnetConfig: FieldViewerConfig = {
  id: 'test-bar-magnet',
  title: 'Bar magnet',
  source: 'bar-magnet',
};

const wireConfig: FieldViewerConfig = {
  id: 'test-wire',
  title: 'Straight conductor',
  source: 'straight-wire',
  current: { min: 0, max: 5, default: 2 },
};

const solenoidConfig: FieldViewerConfig = {
  id: 'test-solenoid',
  title: 'Solenoid',
  source: 'solenoid',
  current: { min: 0, max: 5, default: 2 },
  turns: { min: 2, max: 14, default: 6 },
};

describe('FieldViewerSim — field lines from config alone', () => {
  it.each([
    ['bar-magnet', barMagnetConfig],
    ['straight-wire', wireConfig],
    ['solenoid', solenoidConfig],
    ['loop', { id: 'test-loop', title: 'Loop', source: 'loop', current: { min: 0, max: 5, default: 2 } } as FieldViewerConfig],
  ])('traces field lines for a %s with no per-source code', (_kind, config) => {
    const sim = new FieldViewerSim(config as FieldViewerConfig);
    sim.step(DT);
    expect(lineCount(sim)).toBeGreaterThan(2);
  });

  it('draws no field at all when the current is turned down to zero', () => {
    const sim = new FieldViewerSim(wireConfig);
    sim.params.set('current', 0);
    sim.step(DT);
    expect(lineCount(sim)).toBe(0);
    expect(sim.describeState()).toContain('no current');
  });

  it('keeps a bar magnet`s field even though it has no current control', () => {
    const sim = new FieldViewerSim(barMagnetConfig);
    sim.step(DT);
    expect(lineCount(sim)).toBeGreaterThan(2);
  });

  it('re-traces when the number of turns changes', () => {
    const sim = new FieldViewerSim(solenoidConfig);
    sim.step(DT);
    const before = JSON.stringify(sim.getScene(0).find((n) => n.id === 'field-lines'));
    sim.params.set('turns', 12);
    sim.step(DT);
    expect(JSON.stringify(sim.getScene(0).find((n) => n.id === 'field-lines'))).not.toBe(before);
  });

  it('does NOT re-trace when only the compass moves', () => {
    const sim = new FieldViewerSim(wireConfig);
    sim.step(DT);
    const before = JSON.stringify(sim.getScene(0).find((n) => n.id === 'field-lines'));
    sim.params.set('compassX', 300);
    sim.step(DT);
    // Field lines are a property of the source, not of where you hold a compass.
    expect(JSON.stringify(sim.getScene(0).find((n) => n.id === 'field-lines'))).toBe(before);
  });
});

describe('FieldViewerSim — direction markers', () => {
  it('moves markers along the lines over time', () => {
    const sim = new FieldViewerSim(barMagnetConfig);
    sim.step(DT);
    const before = markers(sim).map((m) => `${m.x.toFixed(2)},${m.y.toFixed(2)}`);
    run(sim, 0.5);
    expect(markers(sim).map((m) => `${m.x.toFixed(2)},${m.y.toFixed(2)}`)).not.toEqual(before);
  });

  it('keeps every marker on the stage and finite, over a long run', () => {
    const sim = new FieldViewerSim(solenoidConfig);
    run(sim, 30);
    for (const marker of markers(sim)) {
      expect(Number.isFinite(marker.x)).toBe(true);
      expect(Number.isFinite(marker.y)).toBe(true);
    }
  });

  it('omits markers when the config turns them off', () => {
    const sim = new FieldViewerSim({ ...barMagnetConfig, id: 'no-flow', showFlowDirection: false });
    sim.step(DT);
    expect(markers(sim)).toHaveLength(0);
  });
});

/**
 * Signed shortest-arc difference in degrees, in (-180, 180]. Comparing raw
 * angles is meaningless across the 0/360 seam — 356 and 4 are 8 degrees apart,
 * not 352.
 */
function arcDelta(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

describe('FieldViewerSim — compass', () => {
  it('settles the needle gradually rather than snapping', () => {
    const sim = new FieldViewerSim(wireConfig);
    sim.step(DT);
    const settled = needleAngle(sim) as number;
    expect(settled).not.toBeNull();

    // Move the compass to a point where the field points a very different way.
    sim.params.set('compassY', 60);
    sim.step(DT);
    const firstFrame = needleAngle(sim) as number;
    run(sim, 1.5);
    const afterSettling = needleAngle(sim) as number;

    // One frame in, the needle has only moved a fraction of the way...
    const firstStep = Math.abs(arcDelta(settled, firstFrame));
    const wholeMove = Math.abs(arcDelta(settled, afterSettling));
    expect(firstStep).toBeLessThan(wholeMove * 0.5);
    // ...and by the end it has actually gone somewhere.
    expect(wholeMove).toBeGreaterThan(20);
  });

  it('takes the short way round rather than unwinding the long way', () => {
    const sim = new FieldViewerSim(wireConfig);
    run(sim, 2);
    const start = needleAngle(sim) as number;

    sim.params.set('reversed', true);
    let previous = start;
    const steps: number[] = [];
    for (let i = 0; i < 200; i++) {
      sim.step(DT);
      const now = needleAngle(sim) as number;
      steps.push(arcDelta(previous, now));
      previous = now;
    }

    // Every step turns the same way — no oscillation, and no reversal partway.
    const forward = steps.filter((s) => s > 1e-9).length;
    const backward = steps.filter((s) => s < -1e-9).length;
    expect(Math.min(forward, backward)).toBe(0);

    // The total rotation is a half turn, not the 180 degrees the other way
    // round (which would show up here as a total near 180 with the opposite
    // sign, or as a total near 540 if it wrapped).
    const total = Math.abs(steps.reduce((a, b) => a + b, 0));
    expect(total).toBeGreaterThan(170);
    expect(total).toBeLessThan(190);

    // Smooth throughout: no single frame teleports.
    expect(Math.max(...steps.map(Math.abs))).toBeLessThan(35);
  });

  it('ends up pointing the opposite way when the current reverses', () => {
    const sim = new FieldViewerSim(wireConfig);
    run(sim, 2);
    const before = needleAngle(sim) as number;
    sim.params.set('reversed', true);
    run(sim, 3);
    const after = needleAngle(sim) as number;
    // A half turn: the shortest arc between them is ~180 degrees.
    expect(Math.abs(arcDelta(before, after))).toBeGreaterThan(175);
  });

  it('reports no direction at a point with no field', () => {
    const sim = new FieldViewerSim({ ...wireConfig, id: 'null-field' });
    sim.params.set('current', 0);
    run(sim, 1);
    expect(sim.probes.getLatest<number | null>('compassAngle')).toBeNull();
    expect(needleAngle(sim)).toBeNull();
  });

  it('reads a stronger field closer to the source', () => {
    const sim = new FieldViewerSim(wireConfig);
    sim.params.set('compassX', 250);
    sim.step(DT);
    const near = sim.probes.getLatest<number>('fieldStrength') as number;
    sim.params.set('compassX', 400);
    sim.step(DT);
    const far = sim.probes.getLatest<number>('fieldStrength') as number;
    expect(near).toBeGreaterThan(far);
  });
});

describe('FieldViewerSim — scene integrity', () => {
  it.each([
    ['bar-magnet', barMagnetConfig],
    ['straight-wire', wireConfig],
    ['solenoid', solenoidConfig],
  ])('%s emits globally unique scene ids', (_kind, config) => {
    const sim = new FieldViewerSim(config as FieldViewerConfig);
    run(sim, 1);
    const ids: string[] = [];
    const walk = (nodes: readonly { id: string; children?: readonly unknown[] }[]) => {
      for (const node of nodes) {
        ids.push(node.id);
        if ('children' in node && Array.isArray(node.children)) walk(node.children as readonly { id: string }[]);
      }
    };
    walk(sim.getScene(0) as readonly { id: string }[]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('produces no NaN geometry for any parameter combination', () => {
    const sim = new FieldViewerSim(solenoidConfig);
    for (const current of [0, 1, 5]) {
      for (const turns of [2, 7, 14]) {
        for (const reversed of [false, true]) {
          sim.params.set('current', current);
          sim.params.set('turns', turns);
          sim.params.set('reversed', reversed);
          run(sim, 0.2);
          expect(JSON.stringify(sim.getScene(0))).not.toContain('NaN');
        }
      }
    }
  });

  it('replays identically after a reset', () => {
    const sim = new FieldViewerSim(barMagnetConfig);
    run(sim, 2);
    const first = JSON.stringify(sim.getScene(0));
    sim.reset();
    run(sim, 2);
    expect(JSON.stringify(sim.getScene(0))).toBe(first);
  });
});

/**
 * A bar magnet's field lines should read as an evenly graded family of closed
 * loops running north to south, not as a scatter of strays.
 *
 * The previous seeding — a ring of points around the north pole — produced
 * both faults at once. One ring seed lay on the magnet's axis, where the field
 * is purely axial, so its line ran dead straight to the frame edge and never
 * curved back. The rest mapped to loops of very different sizes, several
 * leaving the traced region before returning.
 */
describe('FieldViewerSim — bar magnet field shape', () => {
  const lines = (sim: FieldViewerSim): { x: number; y: number }[][] => {
    const group = sim.getScene(0).find((n) => n.id === 'field-lines') as {
      children: readonly { points: readonly (readonly [number, number])[] }[];
    };
    return group.children.map((c) => c.points.map(([x, y]) => ({ x, y })));
  };

  it('draws no straight line running off to the frame edge', () => {
    const sim = new FieldViewerSim(barMagnetConfig);
    sim.step(DT);
    for (const line of lines(sim)) {
      const start = line[0] as { x: number; y: number };
      const end = line[line.length - 1] as { x: number; y: number };
      const span = Math.hypot(end.x - start.x, end.y - start.y);
      // Arc length along the polyline versus straight-line distance between
      // the ends. A genuine field line curves, so its arc is meaningfully
      // longer than its chord; a straight axial escapee has the two equal.
      let arc = 0;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1] as { x: number; y: number };
        const b = line[i] as { x: number; y: number };
        arc += Math.hypot(b.x - a.x, b.y - a.y);
      }
      if (span > 120) expect(arc / span).toBeGreaterThan(1.15);
    }
  });

  it('is symmetric above and below the magnet', () => {
    const sim = new FieldViewerSim(barMagnetConfig);
    sim.step(DT);
    const drawn = lines(sim);
    const above = drawn.filter((l) => (l[Math.floor(l.length / 2)] as { y: number }).y < 150).length;
    const below = drawn.filter((l) => (l[Math.floor(l.length / 2)] as { y: number }).y > 150).length;
    expect(above).toBe(below);
    expect(above).toBeGreaterThan(3);
  });

  it('closes its loops: each line starts and ends near the magnet', () => {
    const sim = new FieldViewerSim(barMagnetConfig);
    sim.step(DT);
    // Every seed sits on the perpendicular bisector, so tracing both ways must
    // reach the two pole regions rather than wandering off.
    let closed = 0;
    for (const line of lines(sim)) {
      const start = line[0] as { x: number; y: number };
      const end = line[line.length - 1] as { x: number; y: number };
      const nearMagnet = (p: { x: number; y: number }) => Math.hypot(p.x - 220, p.y - 150) < 90;
      if (nearMagnet(start) && nearMagnet(end)) closed++;
    }
    expect(closed).toBeGreaterThanOrEqual(lines(sim).length - 2);
  });
});
