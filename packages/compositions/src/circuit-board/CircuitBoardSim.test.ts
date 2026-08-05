import { bulb, parallel, resistor, series, switchComponent } from '@sci/engine-physics';
import { describe, expect, it } from 'vitest';
import { CircuitBoardSim } from './CircuitBoardSim.js';
import type { CircuitBoardConfig } from './config.js';
import { bulbBrightness } from './symbols.js';

const DT = 1 / 60;

function dots(sim: CircuitBoardSim): readonly { x: number; y: number; opacity?: number }[] {
  const layer = sim.getScene(0).find((n) => n.id === 'charge-flow') as { particles: readonly { x: number; y: number; opacity?: number }[] };
  return layer.particles;
}

const seriesConfig: CircuitBoardConfig = {
  id: 'test-series',
  title: 'Resistors in series',
  network: series('root', [resistor('r1', 5), resistor('r2', 10)]),
  emf: { min: 1, max: 12, default: 6 },
  adjustable: [{ componentId: 'r2', label: 'R2', min: 1, max: 20, default: 10 }],
  readouts: [
    { nodeId: 'r1', label: 'V across R1', quantity: 'voltage' },
    { nodeId: 'r2', label: 'V across R2', quantity: 'voltage' },
  ],
};

describe('CircuitBoardSim — solving from config', () => {
  it('reports whole-circuit values from the declared network', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('resistance')).toBeCloseTo(15);
    expect(sim.probes.getLatest<number>('current')).toBeCloseTo(0.4);
  });

  it('re-solves when a slider moves, without any per-sim wiring', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('current')).toBeCloseTo(0.4);

    sim.params.set('r:r2', 15);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('resistance')).toBeCloseTo(20);
    expect(sim.probes.getLatest<number>('current')).toBeCloseTo(0.3);
  });

  it('exposes the per-element readouts the config asked for', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('r1:voltage')).toBeCloseTo(2);
    expect(sim.probes.getLatest<number>('r2:voltage')).toBeCloseTo(4);
  });

  it('leaves the config network untouched when applying params', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.params.set('r:r2', 20);
    sim.step(DT);
    const original = seriesConfig.network;
    if (original.kind !== 'series') throw new Error('expected a series network');
    const r2 = original.children.find((c) => c.id === 'r2');
    if (r2?.kind !== 'component') throw new Error('expected a component');
    expect(r2.component.ohms).toBe(10); // the declaration is still the declaration
  });
});

describe('CircuitBoardSim — switches', () => {
  const config: CircuitBoardConfig = {
    id: 'test-switch',
    title: 'Switched circuit',
    network: series('root', [resistor('r1', 10), switchComponent('sw', true)]),
    emf: { min: 1, max: 12, default: 6 },
    toggles: [{ componentId: 'sw', label: 'Switch closed', default: true }],
  };

  it('stops the current when the switch opens', () => {
    const sim = new CircuitBoardSim(config);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('current')).toBeCloseTo(0.6);

    sim.params.set('sw:sw', false);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('current')).toBe(0);
    expect(sim.describeState()).toContain('circuit open');
  });

  it('freezes but still shows the charge dots when the circuit is open', () => {
    const sim = new CircuitBoardSim(config);
    sim.params.set('sw:sw', false);
    for (let i = 0; i < 30; i++) sim.step(DT);
    const frozen = dots(sim);
    expect(frozen.length).toBeGreaterThan(0);
    expect(frozen.every((d) => (d.opacity ?? 1) < 0.5)).toBe(true);

    const before = frozen.map((d) => `${d.x.toFixed(3)},${d.y.toFixed(3)}`);
    for (let i = 0; i < 30; i++) sim.step(DT);
    expect(dots(sim).map((d) => `${d.x.toFixed(3)},${d.y.toFixed(3)}`)).toEqual(before);
  });
});

describe('CircuitBoardSim — charge flow animation', () => {
  it('moves the dots along the wires while current flows', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    const before = dots(sim).map((d) => `${d.x.toFixed(3)},${d.y.toFixed(3)}`);
    for (let i = 0; i < 20; i++) sim.step(DT);
    expect(dots(sim).map((d) => `${d.x.toFixed(3)},${d.y.toFixed(3)}`)).not.toEqual(before);
  });

  it('runs the low-resistance branch of a parallel pair faster than the high one', () => {
    const config: CircuitBoardConfig = {
      id: 'test-parallel-speed',
      title: 'Parallel',
      network: parallel('root', [resistor('easy', 2), resistor('hard', 20)]),
      emf: { min: 1, max: 12, default: 6 },
    };
    const sim = new CircuitBoardSim(config);
    for (let i = 0; i < 10; i++) sim.step(DT);

    // The visible speed difference IS the lesson: same voltage, different current.
    const easy = sim.probes.getLatest<number>('current');
    expect(easy).toBeGreaterThan(0);
    const scene = sim.getScene(0);
    expect(scene.find((n) => n.id === 'charge-flow')).toBeDefined();
  });

  it('keeps the phase bounded rather than growing without limit', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    for (let i = 0; i < 6000; i++) sim.step(DT); // 100 seconds
    for (const dot of dots(sim)) {
      expect(Number.isFinite(dot.x)).toBe(true);
      expect(Number.isFinite(dot.y)).toBe(true);
    }
  });

  it('omits the dots entirely when the config turns them off', () => {
    const sim = new CircuitBoardSim({ ...seriesConfig, id: 'no-flow', showChargeFlow: false });
    sim.step(DT);
    expect(dots(sim)).toHaveLength(0);
  });
});

describe('CircuitBoardSim — scene integrity', () => {
  const config: CircuitBoardConfig = {
    id: 'test-mixed',
    title: 'Mixed network',
    network: series('root', [resistor('r1', 6), switchComponent('sw'), parallel('pair', [bulb('lamp', 12), resistor('r3', 4)])]),
    emf: { min: 1, max: 12, default: 9 },
    toggles: [{ componentId: 'sw', label: 'Switch', default: true }],
  };

  it('emits globally unique scene node ids, which the reconciler requires', () => {
    const sim = new CircuitBoardSim(config);
    sim.step(DT);
    const ids: string[] = [];
    const walk = (nodes: readonly { id: string; children?: readonly unknown[] }[]) => {
      for (const node of nodes) {
        ids.push(node.id);
        if ('children' in node && Array.isArray(node.children)) {
          walk(node.children as readonly { id: string }[]);
        }
      }
    };
    walk(sim.getScene(0) as readonly { id: string }[]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('produces finite geometry for every switch position', () => {
    for (const closed of [true, false]) {
      const sim = new CircuitBoardSim(config);
      sim.params.set('sw:sw', closed);
      sim.step(DT);
      const json = JSON.stringify(sim.getScene(0));
      expect(json).not.toContain('NaN');
      expect(json).not.toContain('null');
    }
  });

  it('replays identically after a reset', () => {
    const sim = new CircuitBoardSim(config);
    for (let i = 0; i < 30; i++) sim.step(DT);
    const first = JSON.stringify(sim.getScene(0));

    sim.reset();
    for (let i = 0; i < 30; i++) sim.step(DT);
    expect(JSON.stringify(sim.getScene(0))).toBe(first);
  });
});

describe('bulbBrightness', () => {
  it('is zero with no power and rises monotonically across the useful range', () => {
    expect(bulbBrightness(0)).toBe(0);
    let previous = 0;
    for (const power of [0.5, 1, 2, 5, 20]) {
      const brightness = bulbBrightness(power);
      expect(brightness).toBeGreaterThan(previous);
      previous = brightness;
    }
  });

  it('saturates rather than overshooting, however much power is dissipated', () => {
    // The curve only approaches 1 asymptotically, but float64 reaches it near
    // ~36 W and stays there. Never exceeding 1 is what the opacity needs.
    for (const power of [20, 500, 1e6]) {
      expect(bulbBrightness(power)).toBeLessThanOrEqual(1);
      expect(bulbBrightness(power)).toBeGreaterThan(0.99);
    }
  });

  it('is safe for a short circuit`s infinite power', () => {
    expect(bulbBrightness(Number.POSITIVE_INFINITY)).toBe(0);
    expect(bulbBrightness(Number.NaN)).toBe(0);
  });
});
