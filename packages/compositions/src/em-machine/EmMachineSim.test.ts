import { describe, expect, it } from 'vitest';
import type { EmMachineConfig, MachineKind, RingKind } from './config.js';
import { EM_STAGE, EmMachineSim } from './EmMachineSim.js';

const DT = 1 / 60;

function make(kind: MachineKind, extra: Partial<EmMachineConfig> = {}): EmMachineSim {
  return new EmMachineSim({
    id: `test-${kind}`,
    title: kind,
    kind,
    current: { min: 0, max: 5, default: 2, step: 0.5 },
    fieldStrength: { min: 0, max: 3, default: 1.5, step: 0.1 },
    speed: { min: 0.5, max: 4, default: 2, step: 0.25 },
    turns: { min: 1, max: 8, default: 2, step: 1 },
    ...extra,
  } as EmMachineConfig);
}

function run(sim: EmMachineSim, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(DT);
}

function trace(sim: EmMachineSim): readonly (readonly [number, number])[] {
  const group = sim.getScene(0).find((n) => n.id === 'em-trace') as {
    children: readonly { id: string; points?: readonly (readonly [number, number])[] }[];
  };
  return group.children.find((c) => c.id === 'trace-line')?.points ?? [];
}

const ALL: MachineKind[] = ['force-on-conductor', 'motor', 'induction', 'generator'];

describe('EmMachineSim — every machine from config alone', () => {
  it.each(ALL)('%s renders without per-kind code in the view', (kind) => {
    const sim = make(kind);
    run(sim, 0.5);
    const machine = sim.getScene(0).find((n) => n.id === 'em-machine') as { children: readonly unknown[] };
    expect(machine.children.length).toBeGreaterThan(0);
  });

  it.each(ALL)('%s emits globally unique scene ids', (kind) => {
    const sim = make(kind, { allowRingChoice: true });
    run(sim, 0.5);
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

  it.each(ALL)('%s produces no NaN geometry over a long run', (kind) => {
    const sim = make(kind);
    run(sim, 20);
    expect(JSON.stringify(sim.getScene(0))).not.toContain('NaN');
  });

  it.each(ALL)('%s replays identically after a reset', (kind) => {
    const sim = make(kind);
    run(sim, 3);
    const first = JSON.stringify(sim.getScene(0));
    sim.reset();
    run(sim, 3);
    expect(JSON.stringify(sim.getScene(0))).toBe(first);
  });
});

describe('EmMachineSim — force on a conductor (P-42)', () => {
  it('grows the force with both the current and the field — F = BIL', () => {
    const sim = make('force-on-conductor');
    sim.params.set('current', 1);
    sim.params.set('field', 1);
    sim.step(DT);
    const base = sim.probes.getLatest<number>('force') as number;

    sim.params.set('current', 2);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('force')).toBeCloseTo(base * 2);

    sim.params.set('field', 2);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('force')).toBeCloseTo(base * 4);
  });

  it('has no force with no current', () => {
    const sim = make('force-on-conductor');
    sim.params.set('current', 0);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('force')).toBe(0);
  });

  const forceDirection = (sim: EmMachineSim): number => {
    sim.step(DT);
    const machine = sim.getScene(0).find((n) => n.id === 'em-machine') as { children: readonly { id: string; y1?: number; y2?: number }[] };
    const shaft = machine.children.find((c) => c.id === 'force-shaft');
    return Math.sign((shaft?.y2 as number) - (shaft?.y1 as number));
  };

  it('draws the force arrow the other way when the current reverses', () => {
    const sim = make('force-on-conductor');
    const forward = forceDirection(sim);
    sim.params.set('reversed', true);
    expect(forceDirection(sim)).toBe(-forward);
  });

  it('draws it the other way when the field reverses instead', () => {
    const sim = make('force-on-conductor');
    const forward = forceDirection(sim);
    sim.params.set('fieldReversed', true);
    expect(forceDirection(sim)).toBe(-forward);
  });

  it('leaves it alone when both reverse — the half of the rule that is easy to miss', () => {
    const sim = make('force-on-conductor');
    const forward = forceDirection(sim);
    sim.params.set('reversed', true);
    sim.params.set('fieldReversed', true);
    expect(forceDirection(sim)).toBe(forward);
  });

  it('swaps the drawn poles for the field toggle and not for the current one', () => {
    // One toggle doing both at once cannot show the rule, and a toggle labelled
    // "reverse the current" that repaints the magnet is telling the student
    // something different from what it says.
    const poles = (sim: EmMachineSim): string => {
      sim.step(DT);
      const field = sim.getScene(0).find((n) => n.id === 'em-field') as { children: readonly { id: string; text?: string }[] };
      return field.children
        .filter((c) => c.id.endsWith('-label'))
        .map((c) => c.text)
        .join('');
    };
    const sim = make('force-on-conductor');
    const original = poles(sim);
    expect(original).toBe('NS');

    sim.params.set('reversed', true);
    expect(poles(sim)).toBe(original);

    sim.params.set('fieldReversed', true);
    expect(poles(sim)).toBe('SN');
  });
});

describe('EmMachineSim — generator (P-45)', () => {
  it('alternates about zero with slip rings', () => {
    const sim = make('generator', { ring: 'slip-ring' });
    const values: number[] = [];
    for (let i = 0; i < 400; i++) {
      sim.step(DT);
      values.push(sim.probes.getLatest<number>('emf') as number);
    }
    expect(Math.min(...values)).toBeLessThan(-0.1);
    expect(Math.max(...values)).toBeGreaterThan(0.1);
  });

  it('never goes negative with a split ring — that is what makes it DC', () => {
    const sim = make('generator', { ring: 'split-ring' });
    for (let i = 0; i < 400; i++) {
      sim.step(DT);
      expect(sim.probes.getLatest<number>('emf')).toBeGreaterThanOrEqual(0);
    }
  });

  it('changes only the connection between AC and DC, not the coil', () => {
    const sim = make('generator', { ring: 'slip-ring', allowRingChoice: true });
    run(sim, 2);
    const acTrace = trace(sim);
    sim.params.set('ring', 'split-ring');
    const dcTrace = trace(sim);
    expect(dcTrace).not.toEqual(acTrace);
    expect(dcTrace.length).toBe(acTrace.length);
  });

  it('grows the output with speed, field and turns', () => {
    const peak = (overrides: Record<string, number>) => {
      const sim = make('generator', { ring: 'slip-ring' });
      for (const [key, value] of Object.entries(overrides)) sim.params.set(key, value);
      let best = 0;
      for (let i = 0; i < 400; i++) {
        sim.step(DT);
        best = Math.max(best, Math.abs(sim.probes.getLatest<number>('emf') as number));
      }
      return best;
    };
    const base = peak({ field: 1, speed: 1, turns: 1 });
    expect(peak({ field: 2, speed: 1, turns: 1 })).toBeGreaterThan(base);
    expect(peak({ field: 1, speed: 2, turns: 1 })).toBeGreaterThan(base);
    expect(peak({ field: 1, speed: 1, turns: 4 })).toBeGreaterThan(base);
  });

  it('draws a waveform trace inside its frame', () => {
    const sim = make('generator');
    run(sim, 1);
    const points = trace(sim);
    expect(points.length).toBeGreaterThan(50);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(EM_STAGE.viewBoxWidth);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(EM_STAGE.viewBoxHeight);
    }
  });
});

describe('EmMachineSim — the trace stays in its own frame', () => {
  // The frame is 78 units tall. A trace scaled by the wrong amplitude still
  // lands inside the *stage*, so checking the stage is not enough — the moving
  // magnet's emf is a differentiated Gaussian and peaks a long way from the
  // sine amplitude a rotating coil reaches.
  it.each(['motor', 'induction', 'generator'] as MachineKind[])('%s', (kind) => {
    const sim = make(kind, { allowRingChoice: true });
    for (const speed of [0.5, 2, 4]) {
      for (const field of [0.5, 3]) {
        sim.params.set('speed', speed);
        sim.params.set('field', field);
        run(sim, 2);
        for (const [, y] of trace(sim)) {
          expect(y).toBeGreaterThanOrEqual(240);
          expect(y).toBeLessThanOrEqual(318);
        }
      }
    }
  });

  it('fills the frame rather than collapsing onto the zero line', () => {
    for (const kind of ['motor', 'induction', 'generator'] as MachineKind[]) {
      const sim = make(kind);
      run(sim, 3);
      const ys = trace(sim).map(([, y]) => y);
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(40);
    }
  });
});

describe('EmMachineSim — induction (P-44)', () => {
  it('induces an emf in both directions as the magnet goes in and comes out', () => {
    const sim = make('induction');
    const values: number[] = [];
    for (let i = 0; i < 600; i++) {
      sim.step(DT);
      values.push(sim.probes.getLatest<number>('emf') as number);
    }
    // The flux rises then falls, so its rate of change peaks with opposite
    // signs — the reversal Activity 12.3 is built around.
    expect(Math.min(...values)).toBeLessThan(-0.05);
    expect(Math.max(...values)).toBeGreaterThan(0.05);
  });

  it('induces nothing when the magnet is momentarily at rest', () => {
    const sim = make('induction');
    // At the extremes of its travel the magnet reverses, so its speed passes
    // through zero and with it the rate of change of flux.
    let smallest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 600; i++) {
      sim.step(DT);
      smallest = Math.min(smallest, Math.abs(sim.probes.getLatest<number>('emf') as number));
    }
    expect(smallest).toBeLessThan(0.02);
  });

  it('induces more when the magnet is moved faster', () => {
    const peak = (speed: number) => {
      const sim = make('induction');
      sim.params.set('speed', speed);
      let best = 0;
      for (let i = 0; i < 600; i++) {
        sim.step(DT);
        best = Math.max(best, Math.abs(sim.probes.getLatest<number>('emf') as number));
      }
      return best;
    };
    expect(peak(3)).toBeGreaterThan(peak(1));
  });

  it('shows a galvanometer, which is what the activity actually watches', () => {
    const sim = make('induction');
    run(sim, 0.5);
    const galv = sim.getScene(0).find((n) => n.id === 'em-galvanometer') as { children: readonly { id: string }[] };
    expect(galv.children.map((c) => c.id)).toContain('galv-needle');
  });

  it('deflects the needle both ways over a cycle', () => {
    const sim = make('induction');
    const angles: number[] = [];
    for (let i = 0; i < 600; i++) {
      sim.step(DT);
      const galv = sim.getScene(0).find((n) => n.id === 'em-galvanometer') as {
        children: readonly { id: string; transform?: string }[];
      };
      const needle = galv.children.find((c) => c.id === 'galv-needle');
      const match = /rotate\(([-\d.]+)\)/.exec(needle?.transform ?? '');
      if (match) angles.push(Number(match[1]));
    }
    expect(Math.min(...angles)).toBeLessThan(-1);
    expect(Math.max(...angles)).toBeGreaterThan(1);
  });
});

describe('EmMachineSim — motor (P-43)', () => {
  const torqueOverACycle = (ring: RingKind) => {
    const sim = make('motor', { ring });
    const values: number[] = [];
    for (let i = 0; i < 400; i++) {
      sim.step(DT);
      values.push(sim.probes.getLatest<number>('torque') as number);
    }
    return values;
  };

  it('keeps turning: the commutator stops the torque reversing', () => {
    expect(Math.min(...torqueOverACycle('split-ring'))).toBeGreaterThanOrEqual(0);
  });

  it('would reverse every half turn without one — which is why it needs one', () => {
    // The counterpart the previous test is only interesting against. Taking the
    // magnitude of the torque unconditionally makes a slip-ring motor look as
    // though it worked perfectly well, and removes the reason a commutator
    // exists at all.
    const slipRing = torqueOverACycle('slip-ring');
    expect(Math.min(...slipRing)).toBeLessThan(-0.1);
    expect(Math.max(...slipRing)).toBeGreaterThan(0.1);
  });

  it('plots its turning effect, not a voltage it does not produce', () => {
    const sim = make('motor', { ring: 'split-ring' });
    run(sim, 1);
    const label = (sim.getScene(0).find((n) => n.id === 'em-trace') as { children: readonly { id: string; text?: string }[] }).children.find(
      (c) => c.id === 'trace-label',
    );
    expect(label?.text).toContain('turning effect');
  });

  it('draws the commutator and brushes', () => {
    const sim = make('motor', { ring: 'split-ring' });
    sim.step(DT);
    const rings = sim.getScene(0).find((n) => n.id === 'em-rings') as { children: readonly { id: string; text?: string }[] };
    const ids = rings.children.map((c) => c.id);
    expect(ids).toContain('brush-left');
    expect(ids).toContain('ring-left');
    expect(rings.children.map((c) => c.text ?? '').join(' ')).toContain('commutator');
  });

  it('rotates the coil over time', () => {
    const sim = make('motor');
    sim.step(DT);
    const before = JSON.stringify(sim.getScene(0).find((n) => n.id === 'em-machine'));
    run(sim, 0.4);
    expect(JSON.stringify(sim.getScene(0).find((n) => n.id === 'em-machine'))).not.toBe(before);
  });
});
