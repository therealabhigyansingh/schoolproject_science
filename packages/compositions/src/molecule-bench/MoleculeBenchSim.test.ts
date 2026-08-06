import { describe, expect, it } from 'vitest';
import type { MoleculeBenchConfig } from './config.js';
import { MOLECULE_STAGE, MoleculeBenchSim } from './MoleculeBenchSim.js';

const DT = 1 / 60;

const chainBench = (extra: Partial<MoleculeBenchConfig> = {}) =>
  new MoleculeBenchSim({
    id: 'test-chain',
    title: 'Chain',
    chainLength: { min: 1, max: 8, default: 4, step: 1 },
    allowRing: true,
    allowBondOrder: true,
    allowRepresentationChoice: true,
    groups: [
      { value: 'OH', label: 'Alcohol' },
      { value: 'Cl', label: 'Chloro' },
    ],
    ...extra,
  } as MoleculeBenchConfig);

const nodes = (sim: MoleculeBenchSim, groupId: string) => {
  const found = sim.getScene(0).find((n) => n.id === groupId) as { children: readonly { id: string; cx?: number; cy?: number }[] } | undefined;
  return found?.children ?? [];
};

describe('MoleculeBenchSim — the controls build the molecule', () => {
  it('turns the chain-length slider into the alkane series', () => {
    const sim = chainBench();
    for (const [length, formula] of [
      [1, 'CH4'],
      [2, 'C2H6'],
      [4, 'C4H10'],
      [8, 'C8H18'],
    ] as [number, string][]) {
      sim.params.set('chainLength', length);
      sim.step(DT);
      expect(sim.probes.getFormatted('formula')).toBe(formula);
    }
  });

  it('loses two hydrogens when the chain closes into a ring', () => {
    const sim = chainBench();
    sim.params.set('chainLength', 6);
    sim.step(DT);
    expect(sim.probes.getFormatted('formula')).toBe('C6H14');

    sim.params.set('ring', true);
    sim.step(DT);
    expect(sim.probes.getFormatted('formula')).toBe('C6H12');
  });

  it('reports saturation from the bond order rather than from a label', () => {
    const sim = chainBench();
    sim.params.set('chainLength', 2);
    sim.step(DT);
    expect(sim.probes.getFormatted('saturation')).toContain('yes');

    sim.params.set('bondOrder', '2');
    sim.step(DT);
    expect(sim.probes.getFormatted('formula')).toBe('C2H4');
    expect(sim.probes.getFormatted('saturation')).toContain('double');

    sim.params.set('bondOrder', '3');
    sim.step(DT);
    expect(sim.probes.getFormatted('formula')).toBe('C2H2');
    expect(sim.probes.getFormatted('saturation')).toContain('triple');
  });

  it('hangs a functional group on the end of the chain', () => {
    const sim = chainBench();
    sim.params.set('chainLength', 2);
    sim.params.set('group', 'OH');
    sim.step(DT);
    expect(sim.probes.getFormatted('formula')).toBe('C2H6O'); // ethanol

    sim.params.set('group', 'Cl');
    sim.step(DT);
    expect(sim.probes.getFormatted('formula')).toBe('C2H5Cl');
  });
});

describe('MoleculeBenchSim — a fixed list of structures', () => {
  const isomers = () =>
    new MoleculeBenchSim({
      id: 'test-isomers',
      title: 'Isomers',
      molecules: [
        { value: 'butane', label: 'n-Butane', skeleton: { chain: 4 }, note: 'Straight chain.' },
        { value: 'iso', label: 'Isobutane', skeleton: { chain: 3, branches: [{ at: 2, group: 'CH3' }] }, note: 'Branched.' },
      ],
    } as MoleculeBenchConfig);

  it('keeps the formula identical across isomers, which is what makes them isomers', () => {
    const sim = isomers();
    sim.step(DT);
    expect(sim.probes.getFormatted('formula')).toBe('C4H10');
    sim.params.set('molecule', 'iso');
    sim.step(DT);
    expect(sim.probes.getFormatted('formula')).toBe('C4H10');
  });

  it('draws a different structure for each, even though the formula matches', () => {
    const sim = isomers();
    sim.step(DT);
    const straight = JSON.stringify(nodes(sim, 'molecule-atoms').map((n) => [n.cx, n.cy]));
    sim.params.set('molecule', 'iso');
    sim.step(DT);
    expect(JSON.stringify(nodes(sim, 'molecule-atoms').map((n) => [n.cx, n.cy]))).not.toBe(straight);
  });

  it('carries the note that belongs to the selected structure', () => {
    const sim = isomers();
    expect(sim.note).toBe('Straight chain.');
    sim.params.set('molecule', 'iso');
    expect(sim.note).toBe('Branched.');
  });
});

describe('MoleculeBenchSim — the two representations', () => {
  it('draws bond lines structurally and shared electrons in a dot structure', () => {
    const sim = chainBench({ representation: 'structural' });
    sim.params.set('chainLength', 2);
    sim.step(DT);
    expect(nodes(sim, 'molecule-bonds').length).toBeGreaterThan(0);
    expect(nodes(sim, 'molecule-electrons')).toHaveLength(0);

    sim.params.set('representation', 'electron-dot');
    sim.step(DT);
    expect(nodes(sim, 'molecule-bonds')).toHaveLength(0);
    expect(nodes(sim, 'molecule-electrons').length).toBeGreaterThan(0);
  });

  it('draws a double bond as two lines and as two shared pairs', () => {
    const sim = chainBench({ representation: 'structural' });
    sim.params.set('chainLength', 2);
    sim.params.set('bondOrder', '2');
    sim.step(DT);
    // Ethene: one double backbone bond drawn as two lines, plus four C-H bonds.
    expect(nodes(sim, 'molecule-bonds')).toHaveLength(6);

    sim.params.set('representation', 'electron-dot');
    sim.step(DT);
    // Five bonds, of orders 2,1,1,1,1 — six shared pairs, two dots each.
    expect(nodes(sim, 'molecule-electrons').filter((n) => n.id.startsWith('shared-'))).toHaveLength(12);
  });

  it('shows water’s two lone pairs as dots', () => {
    const sim = new MoleculeBenchSim({
      id: 'test-water',
      title: 'Water',
      representation: 'electron-dot',
      molecules: [{ value: 'h2o', label: 'Water', skeleton: { chain: 1, element: 'O' } }],
    } as MoleculeBenchConfig);
    sim.step(DT);
    expect(nodes(sim, 'molecule-electrons').filter((n) => n.id.startsWith('lone-'))).toHaveLength(4);
  });
});

describe('MoleculeBenchSim — the drawing fits the stage', () => {
  it('keeps every atom on screen, from methane to an eight-carbon ring', () => {
    const sim = chainBench();
    for (const length of [1, 2, 4, 6, 8]) {
      for (const ring of [false, true]) {
        for (const group of ['none', 'OH']) {
          sim.params.set('chainLength', length);
          sim.params.set('ring', ring);
          sim.params.set('group', group);
          sim.step(DT);
          for (const atom of nodes(sim, 'molecule-atoms')) {
            if (atom.cx === undefined) continue;
            expect(atom.cx, `${length} carbons, ring=${ring}`).toBeGreaterThanOrEqual(0);
            expect(atom.cx).toBeLessThanOrEqual(MOLECULE_STAGE.viewBoxWidth);
            expect(atom.cy as number).toBeGreaterThanOrEqual(0);
            expect(atom.cy as number).toBeLessThanOrEqual(MOLECULE_STAGE.viewBoxHeight);
          }
        }
      }
    }
  });

  it('does not blow a small molecule up until its symbols collide', () => {
    const sim = chainBench();
    sim.params.set('chainLength', 1);
    sim.step(DT);
    const atoms = nodes(sim, 'molecule-atoms').filter((n) => n.cx !== undefined);
    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        const a = atoms[i] as { cx: number; cy: number };
        const b = atoms[j] as { cx: number; cy: number };
        expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThan(24);
      }
    }
  });

  it('emits globally unique scene ids', () => {
    const sim = chainBench();
    sim.params.set('representation', 'electron-dot');
    sim.params.set('chainLength', 5);
    sim.params.set('group', 'OH');
    sim.step(DT);
    const ids: string[] = [];
    const walk = (list: readonly { id: string; children?: readonly unknown[] }[]) => {
      for (const node of list) {
        ids.push(node.id);
        if ('children' in node && Array.isArray(node.children)) walk(node.children as readonly { id: string }[]);
      }
    };
    walk(sim.getScene(0) as readonly { id: string }[]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('produces no NaN geometry anywhere in the control range', () => {
    const sim = chainBench();
    for (const length of [1, 3, 8]) {
      for (const order of ['1', '2', '3']) {
        sim.params.set('chainLength', length);
        sim.params.set('bondOrder', order);
        sim.step(DT);
        expect(JSON.stringify(sim.getScene(0))).not.toContain('NaN');
      }
    }
  });
});
