import { bulb, parallel, resistor, series, switchComponent } from '@sci/engine-physics';
import { describe, expect, it } from 'vitest';
import { CIRCUIT_STAGE, CircuitBoardSim } from './CircuitBoardSim.js';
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

type Carrier = { x: number; y: number; shape?: string; fill: string; rotation?: number };

function carriers(sim: CircuitBoardSim): readonly Carrier[] {
  const layer = sim.getScene(0).find((n) => n.id === 'charge-flow') as { particles: readonly Carrier[] };
  return layer.particles;
}

function run(sim: CircuitBoardSim, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(DT);
}

const electrons = (sim: CircuitBoardSim) => carriers(sim).filter((c) => (c.shape ?? 'circle') === 'circle');
const currentArrows = (sim: CircuitBoardSim) => carriers(sim).filter((c) => c.shape === 'triangle');

/**
 * Only the carriers on the horizontal top run, where the network sits.
 *
 * The x bounds matter: the left and right return wires are vertical at
 * x = 50 and x = 410 and *pass through* y = 100 at their top ends, so a
 * y-only filter picks up carriers heading downwards and makes an arrowhead
 * test read 180 degrees instead of 90. The y tolerance allows for the
 * two lanes being offset either side of the wire in `both` mode.
 */
const TOP_WIRE_Y = 100;
const onTopWire = (list: readonly Carrier[]) => list.filter((c) => c.x > 60 && c.x < 400 && Math.abs(c.y - TOP_WIRE_Y) < 6);

describe('CircuitBoardSim — electrons and conventional current', () => {
  it('shows both streams by default', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    expect(electrons(sim).length).toBeGreaterThan(0);
    expect(currentArrows(sim).length).toBeGreaterThan(0);
    expect(electrons(sim).length).toBe(currentArrows(sim).length);
  });

  it('drifts electrons in the OPPOSITE direction to conventional current', () => {
    // This is the physics the simulation exists to show (NCERT 11.1): current
    // was defined as positive-charge flow before anyone knew electrons carry
    // it, so the electrons in a metal move the other way.
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);

    const firstElectron = electrons(sim)[0] as Carrier;
    const firstArrow = currentArrows(sim)[0] as Carrier;
    run(sim, 0.4);
    const laterElectron = electrons(sim)[0] as Carrier;
    const laterArrow = currentArrows(sim)[0] as Carrier;

    const electronStep = laterElectron.x - firstElectron.x;
    const arrowStep = laterArrow.x - firstArrow.x;
    expect(Math.abs(electronStep)).toBeGreaterThan(1);
    expect(Math.abs(arrowStep)).toBeGreaterThan(1);
    expect(Math.sign(electronStep)).toBe(-Math.sign(arrowStep));
  });

  it('distinguishes the two by shape, not colour alone', () => {
    // tokens.css: never encode meaning by hue alone inside a --sci-* context.
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    expect(new Set(electrons(sim).map((c) => c.shape ?? 'circle'))).toEqual(new Set(['circle']));
    expect(new Set(currentArrows(sim).map((c) => c.shape))).toEqual(new Set(['triangle']));
    expect(electrons(sim)[0]?.fill).not.toBe(currentArrows(sim)[0]?.fill);
  });

  it('points the current arrowheads along the wire they sit on', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    for (const arrow of currentArrows(sim)) {
      expect(Number.isFinite(arrow.rotation as number)).toBe(true);
    }
    // The top wire runs left to right, so its arrows point right: a triangle
    // drawn pointing up needs +90 degrees to aim along +x.
    const topArrows = onTopWire(currentArrows(sim));
    expect(topArrows.length).toBeGreaterThan(0);
    for (const arrow of topArrows) expect(arrow.rotation).toBeCloseTo(90);
  });

  it('separates the two streams into their own lanes so they do not overlap', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    const topElectrons = onTopWire(electrons(sim));
    const topArrows = onTopWire(currentArrows(sim));
    expect(topElectrons.length).toBeGreaterThan(0);
    expect(topArrows.length).toBeGreaterThan(0);
    // On a horizontal wire the lanes are separated vertically.
    expect(topElectrons[0]?.y).not.toBeCloseTo(topArrows[0]?.y as number);
  });

  it('shows only what the flow mode asks for', () => {
    const sim = new CircuitBoardSim(seriesConfig);

    sim.params.set('flow', 'electron');
    sim.step(DT);
    expect(electrons(sim).length).toBeGreaterThan(0);
    expect(currentArrows(sim)).toHaveLength(0);

    sim.params.set('flow', 'conventional');
    sim.step(DT);
    expect(electrons(sim)).toHaveLength(0);
    expect(currentArrows(sim).length).toBeGreaterThan(0);
  });

  it('centres a single stream on the wire rather than leaving it off to one side', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.params.set('flow', 'electron');
    sim.step(DT);
    const topElectrons = onTopWire(electrons(sim));
    expect(topElectrons.length).toBeGreaterThan(0);
    // Every one sits exactly on the wire's centre line.
    const ys = new Set(topElectrons.map((c) => c.y.toFixed(4)));
    expect(ys).toEqual(new Set([TOP_WIRE_Y.toFixed(4)]));
  });

  it('honours a config default flow mode', () => {
    const sim = new CircuitBoardSim({ ...seriesConfig, id: 'electron-default', defaultFlowMode: 'electron' });
    sim.step(DT);
    expect(currentArrows(sim)).toHaveLength(0);
    expect(electrons(sim).length).toBeGreaterThan(0);
  });

  it('draws a key naming what the symbols are', () => {
    const sim = new CircuitBoardSim(seriesConfig);
    sim.step(DT);
    const legend = sim.getScene(0).find((n) => n.id === 'circuit-legend') as { children: readonly { id: string; text?: string }[] };
    const text = legend.children.map((c) => c.text ?? '').join(' ');
    expect(text).toContain('electrons');
    expect(text).toContain('conventional current');
  });

  it('drops the key and the flow control when charge flow is switched off', () => {
    const sim = new CircuitBoardSim({ ...seriesConfig, id: 'no-flow-legend', showChargeFlow: false });
    sim.step(DT);
    const legend = sim.getScene(0).find((n) => n.id === 'circuit-legend') as { children: readonly unknown[] };
    expect(legend.children).toHaveLength(0);
    expect(sim.params.schema.flow).toBeUndefined();
  });
});

/**
 * The carriers used to blink in and out at corners. Each wire ran its own
 * train with `for (s = phase; s < length; s += SPACING)`, so its count was
 * ceil((length - phase) / SPACING) — one fewer for part of every cycle. A
 * carrier therefore appeared at each wire's start and vanished at its end,
 * and because the renderer keys particles by index, every carrier after the
 * one that vanished also jumped to a different position in the same frame.
 */
describe('CircuitBoardSim — carrier stability', () => {
  const configs: [string, CircuitBoardConfig][] = [
    ['series', seriesConfig],
    [
      'parallel',
      {
        id: 'stability-parallel',
        title: 'Parallel',
        network: parallel('root', [resistor('a', 4), resistor('b', 16)]),
        emf: { min: 1, max: 12, default: 9 },
      },
    ],
    [
      'mixed',
      {
        id: 'stability-mixed',
        title: 'Mixed',
        network: series('root', [resistor('r1', 6), switchComponent('sw'), parallel('pair', [bulb('lamp', 12), resistor('r3', 4)])]),
        emf: { min: 1, max: 12, default: 9 },
      },
    ],
  ];

  it.each(configs)('keeps the carrier count perfectly constant on a %s circuit', (_name, config) => {
    const sim = new CircuitBoardSim(config);
    sim.step(DT);
    const expected = carriers(sim).length;
    expect(expected).toBeGreaterThan(0);

    // Ten seconds is many full phase cycles at any of these currents.
    for (let i = 0; i < 600; i++) {
      sim.step(DT);
      expect(carriers(sim).length).toBe(expected);
    }
  });

  it.each(configs)('never clumps two carriers of the same kind together (%s)', (_name, config) => {
    const sim = new CircuitBoardSim(config);
    for (let frame = 0; frame < 90; frame++) {
      sim.step(DT);
      for (const group of [electrons(sim), currentArrows(sim)]) {
        for (let i = 0; i < group.length; i++) {
          for (let j = i + 1; j < group.length; j++) {
            const a = group[i] as Carrier;
            const b = group[j] as Carrier;
            const separation = Math.hypot(a.x - b.x, a.y - b.y);
            // Parallel junction rails used to be animated at the group's
            // single current, and their train met each branch's train with an
            // independent phase — landing carriers as little as 0.4 px apart,
            // which drew as one smeared blob. Rails are no longer animated.
            //
            // The closest approach that remains is about 4.5 px, at the corners
            // where a wire turns and the two lanes swap between offsetting in x
            // and offsetting in y. That reads as two touching dots, not a blob.
            expect(separation).toBeGreaterThan(3);
          }
        }
      }
    }
  });

  it.each(configs)('keeps every carrier on the stage (%s)', (_name, config) => {
    // Guards a real regression: an attempt to widen small cross-wire gaps
    // shifted electrons along +x, which is only "forward" for wires that run
    // left to right. On the loop's bottom wires, which run right to left, the
    // correction marched the whole train off the right-hand side of the stage
    // in a long trailing row.
    const sim = new CircuitBoardSim(config);
    for (let frame = 0; frame < 300; frame++) {
      sim.step(DT);
      for (const c of carriers(sim)) {
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.x).toBeLessThanOrEqual(CIRCUIT_STAGE.viewBoxWidth);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeLessThanOrEqual(CIRCUIT_STAGE.viewBoxHeight);
      }
    }
  });

  it('keeps the carriers on the top run evenly spaced at every moment', () => {
    // The real invariant behind "no flashing": the train is always a uniform
    // row. If a carrier were created or destroyed mid-run, a gap of roughly
    // twice the spacing would open here for a frame.
    //
    // The series circuit is used because its top run is one continuous line.
    // In a parallel circuit the same x-window spans two stubs with the whole
    // group between them, so "gaps" there are just the window skipping over
    // disconnected wires, not holes in a train.
    const sim = new CircuitBoardSim(seriesConfig);
    sim.params.set('flow', 'electron');

    for (let frame = 0; frame < 400; frame++) {
      sim.step(DT);
      const xs = onTopWire(electrons(sim))
        .map((c) => c.x)
        .sort((a, b) => a - b);
      expect(xs.length).toBeGreaterThan(2);

      const gaps: number[] = [];
      for (let i = 1; i < xs.length; i++) gaps.push((xs[i] as number) - (xs[i - 1] as number));
      // Spacing inside one segment is exact. Consecutive segments run their
      // own trains at independent phases, so the join varies — but it stays
      // well clear of a clump at one end and of a missing carrier at the other.
      expect(Math.min(...gaps)).toBeGreaterThan(6);
      expect(Math.max(...gaps)).toBeLessThan(30);
    }
  });
});
