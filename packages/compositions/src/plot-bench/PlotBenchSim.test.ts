import { describe, expect, it } from 'vitest';
import type { PlotBenchConfig } from './config.js';
import { PLOT_STAGE, PlotBenchSim } from './PlotBenchSim.js';

const DT = 1 / 60;

function curveRuns(sim: PlotBenchSim): { id: string; points: readonly (readonly [number, number])[] }[] {
  const group = sim.getScene(0).find((n) => n.id === 'plot-curves') as {
    children: readonly { id: string; points: readonly (readonly [number, number])[] }[];
  };
  return [...group.children];
}

const linear: PlotBenchConfig = {
  id: 'test-linear',
  title: 'Straight line',
  x: { label: 'x', min: 0, max: 10 },
  y: { label: 'y', min: 0, max: 20 },
  curves: [{ id: 'line', label: 'y = m x', colour: '#000', evaluate: (x, params) => x * (typeof params.m === 'number' ? params.m : 1) }],
  controls: [{ key: 'm', label: 'Slope', min: 0.5, max: 2, default: 1, step: 0.1 }],
  cursor: { label: 'x', default: 5 },
  readouts: [{ id: 'y', label: 'y', compute: (params, x) => x * (typeof params.m === 'number' ? params.m : 1) }],
};

/** A relation with a pole in the middle of the axis, like the mirror formula. */
const withPole: PlotBenchConfig = {
  id: 'test-pole',
  title: 'Has an asymptote',
  x: { label: 'u', min: -10, max: -1 },
  y: { label: 'v', min: -30, max: 30, zeroLine: true },
  curves: [
    {
      id: 'v',
      label: 'v',
      colour: '#000',
      evaluate: (u) => {
        const denominator = 1 / -5 - 1 / u;
        return Math.abs(denominator) < 1e-6 ? null : 1 / denominator;
      },
    },
  ],
};

describe('PlotBenchSim', () => {
  it('draws the curve a config supplies', () => {
    const sim = new PlotBenchSim(linear);
    sim.step(DT);
    const runs = curveRuns(sim);
    expect(runs).toHaveLength(1);
    expect(runs[0]?.points.length).toBeGreaterThan(50);
  });

  it('redraws when a control moves', () => {
    const sim = new PlotBenchSim(linear);
    sim.step(DT);
    const before = JSON.stringify(curveRuns(sim));
    sim.params.set('m', 2);
    sim.step(DT);
    expect(JSON.stringify(curveRuns(sim))).not.toBe(before);
  });

  it('maps the axes onto the plot area, y growing upwards on screen', () => {
    const sim = new PlotBenchSim(linear);
    sim.step(DT);
    const points = curveRuns(sim)[0]?.points as readonly (readonly [number, number])[];
    const first = points[0] as readonly [number, number];
    const last = points[points.length - 1] as readonly [number, number];
    expect(last[0]).toBeGreaterThan(first[0]); // x increases to the right
    expect(last[1]).toBeLessThan(first[1]); // larger y is higher up
  });

  it('keeps every plotted point inside the stage', () => {
    const sim = new PlotBenchSim(linear);
    for (const m of [0.5, 1, 2]) {
      sim.params.set('m', m);
      sim.step(DT);
      for (const run of curveRuns(sim)) {
        for (const [x, y] of run.points) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(PLOT_STAGE.viewBoxWidth);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(PLOT_STAGE.viewBoxHeight);
        }
      }
    }
  });

  it('breaks the line at an asymptote instead of drawing across it', () => {
    // A single polyline through the pole would join +infinity to -infinity
    // with a near-vertical segment that looks like part of the curve.
    const sim = new PlotBenchSim(withPole);
    sim.step(DT);
    const runs = curveRuns(sim);
    expect(runs.length).toBeGreaterThan(1);
    for (const run of runs) expect(run.points.length).toBeGreaterThan(1);
  });

  it('gives each run a unique scene id', () => {
    const sim = new PlotBenchSim(withPole);
    sim.step(DT);
    const ids = curveRuns(sim).map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('computes readouts at the cursor', () => {
    const sim = new PlotBenchSim(linear);
    sim.params.set('m', 2);
    sim.params.set('cursorX', 3);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('y')).toBeCloseTo(6);
  });

  it('shows a dash for a readout that is undefined there', () => {
    const sim = new PlotBenchSim({
      ...withPole,
      id: 'test-pole-readout',
      readouts: [{ id: 'v', label: 'v', compute: () => null }],
    });
    sim.step(DT);
    expect(sim.probes.getFormatted('v')).toBe('—');
  });

  it('draws a cursor only when the config asks for one', () => {
    const withCursor = new PlotBenchSim(linear);
    const without = new PlotBenchSim({ ...withPole, id: 'no-cursor' });
    withCursor.step(DT);
    without.step(DT);
    const cursorChildren = (sim: PlotBenchSim) =>
      (sim.getScene(0).find((n) => n.id === 'plot-cursor') as { children: readonly unknown[] }).children.length;
    expect(cursorChildren(withCursor)).toBeGreaterThan(0);
    expect(cursorChildren(without)).toBe(0);
  });

  it('emits globally unique scene ids', () => {
    const sim = new PlotBenchSim(linear);
    sim.step(DT);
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

  it('produces no NaN geometry for any control value', () => {
    const sim = new PlotBenchSim(linear);
    for (const m of [0.5, 1.3, 2]) {
      for (const cursor of [0, 5, 10]) {
        sim.params.set('m', m);
        sim.params.set('cursorX', cursor);
        sim.step(DT);
        expect(JSON.stringify(sim.getScene(0))).not.toContain('NaN');
      }
    }
  });

  it('supports a select control', () => {
    const sim = new PlotBenchSim({
      ...linear,
      id: 'test-select',
      controls: [
        { kind: 'select', key: 'material', label: 'Material', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], default: 'a' },
      ],
      curves: [{ id: 'c', label: 'c', colour: '#000', evaluate: (x, params) => (params.material === 'b' ? x * 2 : x) }],
    });
    sim.step(DT);
    const before = JSON.stringify(curveRuns(sim));
    sim.params.set('material', 'b');
    sim.step(DT);
    expect(JSON.stringify(curveRuns(sim))).not.toBe(before);
  });
});
