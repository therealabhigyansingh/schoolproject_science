import { describe, expect, it } from 'vitest';
import { parseFormula } from '../substance/formula.js';
import { VALENCE, buildMolecule } from './molecule.js';

const bondsOn = (molecule: ReturnType<typeof buildMolecule>, id: string) =>
  molecule.bonds.filter((b) => b.from === id || b.to === id).reduce((total, b) => total + b.order, 0);

describe('buildMolecule — valency is the rule, not a caption', () => {
  it('gives every atom in every structure exactly its own number of bonds', () => {
    const skeletons = [
      { chain: 1 },
      { chain: 2 },
      { chain: 4 },
      { chain: 2, chainBonds: [2 as const] },
      { chain: 2, chainBonds: [3 as const] },
      { chain: 6, ring: true },
      { chain: 4, branches: [{ at: 2, group: 'CH3' }] },
      { chain: 2, branches: [{ at: 2, group: 'OH' }] },
      { chain: 2, branches: [{ at: 2, group: 'double-O' }, { at: 2, group: 'OH' }] },
      { chain: 1, element: 'O' },
      { chain: 1, element: 'N' },
      { chain: 2, element: 'O', chainBonds: [2 as const] },
    ];
    for (const skeleton of skeletons) {
      const molecule = buildMolecule(skeleton);
      for (const atom of molecule.atoms) {
        expect(bondsOn(molecule, atom.id), `${atom.element} in ${molecule.formula}`).toBe(VALENCE[atom.element]);
      }
      expect(molecule.satisfied).toBe(true);
    }
  });

  it('makes a single carbon come out as methane', () => {
    const methane = buildMolecule({ chain: 1 });
    expect(methane.formula).toBe('CH4');
    expect(methane.atoms.filter((a) => a.element === 'H')).toHaveLength(4);
  });

  it('builds the alkanes as CnH2n+2, with nobody having listed a hydrogen', () => {
    for (let n = 1; n <= 6; n++) {
      const counts = parseFormula(buildMolecule({ chain: n }).formula);
      expect(counts.C).toBe(n);
      expect(counts.H).toBe(2 * n + 2);
    }
  });

  it('drops two hydrogens for a double bond and four for a triple', () => {
    expect(buildMolecule({ chain: 2 }).formula).toBe('C2H6'); // ethane
    expect(buildMolecule({ chain: 2, chainBonds: [2] }).formula).toBe('C2H4'); // ethene
    expect(buildMolecule({ chain: 2, chainBonds: [3] }).formula).toBe('C2H2'); // ethyne
  });

  it('closes a ring into CnH2n', () => {
    const cyclohexane = parseFormula(buildMolecule({ chain: 6, ring: true }).formula);
    expect(cyclohexane.C).toBe(6);
    expect(cyclohexane.H).toBe(12);
    expect(buildMolecule({ chain: 6, ring: true }).bonds.filter((b) => b.from.startsWith('b') && b.to.startsWith('b'))).toHaveLength(6);
  });
});

describe('buildMolecule — the Ch 4 structures by name', () => {
  const formula = (skeleton: Parameters<typeof buildMolecule>[0]) => buildMolecule(skeleton).formula;

  it('builds the simple covalent molecules of §4.1', () => {
    expect(formula({ chain: 2, element: 'H' })).toBe('H2');
    expect(formula({ chain: 2, element: 'O', chainBonds: [2] })).toBe('O2');
    expect(formula({ chain: 2, element: 'N', chainBonds: [3] })).toBe('N2');
    expect(formula({ chain: 1, element: 'O' })).toBe('H2O');
    expect(formula({ chain: 1, element: 'N' })).toBe('H3N');
    expect(formula({ chain: 1 })).toBe('CH4');
  });

  it('builds the functional-group compounds of §4.2.5', () => {
    expect(formula({ chain: 2, branches: [{ at: 2, group: 'OH' }] })).toBe('C2H6O'); // ethanol
    expect(formula({ chain: 2, branches: [{ at: 2, group: 'double-O' }] })).toBe('C2H4O'); // ethanal
    expect(formula({ chain: 3, branches: [{ at: 2, group: 'double-O' }] })).toBe('C3H6O'); // propanone
    expect(formula({ chain: 2, branches: [{ at: 2, group: 'double-O' }, { at: 2, group: 'OH' }] })).toBe('C2H4O2'); // ethanoic acid
    expect(formula({ chain: 1, branches: [{ at: 1, group: 'Cl' }] })).toBe('CH3Cl'); // chloromethane
  });

  it('gives isomers the same formula and different structures', () => {
    // The definition of an isomer, and the thing an isomer explorer has to get
    // right: n-butane and isobutane are both C4H10.
    const butane = buildMolecule({ chain: 4 });
    const isobutane = buildMolecule({ chain: 3, branches: [{ at: 2, group: 'CH3' }] });
    expect(butane.formula).toBe('C4H10');
    expect(isobutane.formula).toBe('C4H10');
    expect(butane.bonds.length).toBe(isobutane.bonds.length);

    // ...but the carbon skeletons differ: isobutane has a carbon bonded to
    // three other carbons, and n-butane has none.
    const carbonNeighbours = (m: typeof butane, id: string) =>
      m.bonds.filter((b) => (b.from === id || b.to === id) && (m.atoms.find((a) => a.id === (b.from === id ? b.to : b.from))?.element === 'C')).length;
    const branchiest = (m: typeof butane) => Math.max(...m.atoms.filter((a) => a.element === 'C').map((a) => carbonNeighbours(m, a.id)));
    expect(branchiest(butane)).toBe(2);
    expect(branchiest(isobutane)).toBe(3);
  });

  it('gives the three pentane isomers one formula between them', () => {
    for (const skeleton of [
      { chain: 5 },
      { chain: 4, branches: [{ at: 2, group: 'CH3' }] },
      { chain: 3, branches: [{ at: 2, group: 'CH3' }, { at: 2, group: 'CH3' }] },
    ]) {
      expect(buildMolecule(skeleton).formula).toBe('C5H12');
    }
  });
});

describe('buildMolecule — electron-dot structures', () => {
  it('leaves water two lone pairs and ammonia one', () => {
    const water = buildMolecule({ chain: 1, element: 'O' });
    expect(water.atoms.find((a) => a.element === 'O')?.lonePairs).toBe(2);

    const ammonia = buildMolecule({ chain: 1, element: 'N' });
    expect(ammonia.atoms.find((a) => a.element === 'N')?.lonePairs).toBe(1);
  });

  it('leaves methane none, because carbon shares all four of its outer electrons', () => {
    const methane = buildMolecule({ chain: 1 });
    expect(methane.atoms.find((a) => a.element === 'C')?.lonePairs).toBe(0);
  });

  it('leaves each oxygen in O₂ two lone pairs — six outer electrons, two shared', () => {
    const oxygen = buildMolecule({ chain: 2, element: 'O', chainBonds: [2] });
    for (const atom of oxygen.atoms) expect(atom.lonePairs).toBe(2);
  });
});

describe('buildMolecule — layout', () => {
  it('never puts two atoms on top of each other', () => {
    for (const skeleton of [
      { chain: 6 },
      { chain: 6, ring: true },
      { chain: 3, branches: [{ at: 2, group: 'CH3' }, { at: 2, group: 'CH3' }] },
      { chain: 2, branches: [{ at: 2, group: 'double-O' }, { at: 2, group: 'OH' }] },
      { chain: 1 },
    ]) {
      const { atoms, formula } = buildMolecule(skeleton);
      for (let i = 0; i < atoms.length; i++) {
        for (let j = i + 1; j < atoms.length; j++) {
          const a = atoms[i] as (typeof atoms)[number];
          const b = atoms[j] as (typeof atoms)[number];
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${formula}: ${a.element}${i} and ${b.element}${j} coincide`).toBeGreaterThan(8);
        }
      }
    }
  });

  it('is deterministic, so a structure does not shuffle between frames', () => {
    const once = JSON.stringify(buildMolecule({ chain: 4, branches: [{ at: 2, group: 'OH' }] }));
    const twice = JSON.stringify(buildMolecule({ chain: 4, branches: [{ at: 2, group: 'OH' }] }));
    expect(twice).toBe(once);
  });

  it('reports the highest bond order, which is what saturated means', () => {
    expect(buildMolecule({ chain: 2 }).maxBondOrder).toBe(1);
    expect(buildMolecule({ chain: 2, chainBonds: [2] }).maxBondOrder).toBe(2);
    expect(buildMolecule({ chain: 3, chainBonds: [1, 3] }).maxBondOrder).toBe(3);
  });

  it('refuses an element it has no valency for, rather than guessing', () => {
    expect(() => buildMolecule({ chain: 1, element: 'Xe' })).toThrow(/valency/i);
  });

  it('refuses a functional group it does not know', () => {
    expect(() => buildMolecule({ chain: 2, branches: [{ at: 1, group: 'SO3H' }] })).toThrow(/SO3H/);
  });
});
