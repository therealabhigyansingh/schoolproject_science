import { type LabColor, hexToLab } from '@sci/core-math';
import { type ElementCounts, parseFormula } from './formula.js';

export type MatterState = 'solid' | 'liquid' | 'gas' | 'aqueous';

export interface Substance {
  readonly id: string;
  readonly formula: string;
  readonly name: string;
  readonly state: MatterState;
  /** Perceptual colour in LAB (PLAN.md §5.2) — mixed via core-math's mixLabWeighted, never averaged as raw RGB. */
  readonly labColor: LabColor;
  readonly molarMassGPerMol?: number;
  /** Roughly: does this substance stay dissolved in water, or settle out as a precipitate? */
  readonly soluble?: boolean;
  readonly hazard?: 'irritant' | 'corrosive' | 'flammable' | 'toxic';
}

export function defineSubstance(input: Omit<Substance, 'labColor'> & { color: string }): Substance {
  const { color, ...rest } = input;
  return { ...rest, labColor: hexToLab(color) };
}

export function substanceElementCounts(substance: Substance): ElementCounts {
  return parseFormula(substance.formula);
}

/**
 * Starter registry (PLAN.md §5.2 — "adding NCERT reactions becomes data
 * entry"). Deliberately small: exactly what Cluster D's first sims need.
 * Extend this, don't fork it — every reaction should reference substances
 * here rather than inlining ad hoc colour/state data in sim code.
 */
export const SUBSTANCES: Record<string, Substance> = {
  water: defineSubstance({ id: 'water', formula: 'H2O', name: 'Water', state: 'liquid', color: '#eaf4ff', soluble: true }),

  sodiumSulfate: defineSubstance({
    id: 'sodiumSulfate',
    formula: 'Na2SO4',
    name: 'Sodium sulfate',
    state: 'aqueous',
    color: '#f2f6fb', // colourless in solution
    soluble: true,
    molarMassGPerMol: 142.04,
  }),
  bariumChloride: defineSubstance({
    id: 'bariumChloride',
    formula: 'BaCl2',
    name: 'Barium chloride',
    state: 'aqueous',
    color: '#f2f6fb', // colourless in solution
    soluble: true,
    molarMassGPerMol: 208.23,
  }),
  bariumSulfate: defineSubstance({
    id: 'bariumSulfate',
    formula: 'BaSO4',
    name: 'Barium sulfate',
    state: 'solid',
    color: '#f7f7f5', // characteristic dense white precipitate
    soluble: false,
    molarMassGPerMol: 233.39,
  }),
  sodiumChloride: defineSubstance({
    id: 'sodiumChloride',
    formula: 'NaCl',
    name: 'Sodium chloride',
    state: 'aqueous',
    color: '#f2f6fb', // colourless in solution
    soluble: true,
    molarMassGPerMol: 58.44,
  }),

  copperSulfate: defineSubstance({
    id: 'copperSulfate',
    formula: 'CuSO4',
    name: 'Copper(II) sulfate',
    state: 'aqueous',
    color: '#2f6fd6',
    soluble: true,
  }),
  sodiumCarbonate: defineSubstance({
    id: 'sodiumCarbonate',
    formula: 'Na2CO3',
    name: 'Sodium carbonate',
    state: 'aqueous',
    color: '#f4f7f9',
    soluble: true,
  }),
  carbonDioxide: defineSubstance({
    id: 'carbonDioxide',
    formula: 'CO2',
    name: 'Carbon dioxide',
    state: 'gas',
    color: '#dfe7ef',
    soluble: false,
  }),
  hydrochloricAcid: defineSubstance({
    id: 'hydrochloricAcid',
    formula: 'HCl',
    name: 'Hydrochloric acid',
    state: 'aqueous',
    color: '#f2f6fb',
    soluble: true,
    hazard: 'corrosive',
  }),
  sodiumHydroxide: defineSubstance({
    id: 'sodiumHydroxide',
    formula: 'NaOH',
    name: 'Sodium hydroxide',
    state: 'aqueous',
    color: '#f2f6fb',
    soluble: true,
    hazard: 'corrosive',
  }),

  iron: defineSubstance({ id: 'iron', formula: 'Fe', name: 'Iron', state: 'solid', color: '#8a8f98', soluble: false }),
  copper: defineSubstance({ id: 'copper', formula: 'Cu', name: 'Copper', state: 'solid', color: '#c7783f', soluble: false }),
  ironSulfate: defineSubstance({
    id: 'ironSulfate',
    formula: 'FeSO4',
    name: 'Iron(II) sulfate',
    state: 'aqueous',
    color: '#c7d9a8', // pale green, the classic FeSO4 solution colour
    soluble: true,
  }),
};
