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
  /**
   * Less dense than water, so a lump of it sits on the surface rather than on
   * the bottom.
   *
   * True of very few things in the syllabus, and NCERT calls it out for the one
   * that matters: sodium floats on water while it reacts, skating about on the
   * hydrogen it is giving off. Zinc, iron and marble all sink, and drawing them
   * all in the same place would lose a detail the text asks students to notice.
   */
  readonly floats?: boolean;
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

  // ---- Ch 1 §1.2: combination, decomposition, displacement, redox ----

  oxygen: defineSubstance({ id: 'oxygen', formula: 'O2', name: 'Oxygen', state: 'gas', color: '#dbe8f5', soluble: false }),
  hydrogen: defineSubstance({ id: 'hydrogen', formula: 'H2', name: 'Hydrogen', state: 'gas', color: '#eef4fb', soluble: false, hazard: 'flammable' }),

  magnesium: defineSubstance({ id: 'magnesium', formula: 'Mg', name: 'Magnesium', state: 'solid', color: '#b8bcc4', soluble: false, hazard: 'flammable' }),
  magnesiumOxide: defineSubstance({
    id: 'magnesiumOxide',
    formula: 'MgO',
    name: 'Magnesium oxide',
    state: 'solid',
    color: '#f4f4f0', // the white ash left on the tongs
    soluble: false,
  }),

  calciumOxide: defineSubstance({ id: 'calciumOxide', formula: 'CaO', name: 'Calcium oxide (quicklime)', state: 'solid', color: '#f0eee6', soluble: false }),
  calciumHydroxide: defineSubstance({
    id: 'calciumHydroxide',
    formula: 'Ca(OH)2',
    name: 'Calcium hydroxide (slaked lime)',
    state: 'aqueous',
    color: '#f4f6f2',
    soluble: true, // sparingly, but it is the limewater of the CO2 test
  }),

  ferrousSulfateCrystals: defineSubstance({
    id: 'ferrousSulfateCrystals',
    formula: 'FeSO4.7H2O',
    name: 'Ferrous sulphate crystals',
    state: 'solid',
    color: '#7ab389', // the green vitriol of Activity 1.5
    soluble: false,
  }),
  ironOxide: defineSubstance({ id: 'ironOxide', formula: 'Fe2O3', name: 'Iron(III) oxide', state: 'solid', color: '#8b4a2f', soluble: false }),
  sulfurDioxide: defineSubstance({ id: 'sulfurDioxide', formula: 'SO2', name: 'Sulphur dioxide', state: 'gas', color: '#e6dcb4', soluble: false, hazard: 'toxic' }),
  sulfurTrioxide: defineSubstance({ id: 'sulfurTrioxide', formula: 'SO3', name: 'Sulphur trioxide', state: 'gas', color: '#e8e4d2', soluble: false, hazard: 'toxic' }),

  leadNitrate: defineSubstance({ id: 'leadNitrate', formula: 'Pb(NO3)2', name: 'Lead nitrate', state: 'solid', color: '#f5f5f2', soluble: true, hazard: 'toxic' }),
  leadOxide: defineSubstance({ id: 'leadOxide', formula: 'PbO', name: 'Lead(II) oxide', state: 'solid', color: '#dcb945', soluble: false, hazard: 'toxic' }),
  nitrogenDioxide: defineSubstance({
    id: 'nitrogenDioxide',
    formula: 'NO2',
    name: 'Nitrogen dioxide',
    state: 'gas',
    color: '#a8642c', // the brown fumes that identify this decomposition
    soluble: false,
    hazard: 'toxic',
  }),

  silverChloride: defineSubstance({ id: 'silverChloride', formula: 'AgCl', name: 'Silver chloride', state: 'solid', color: '#f4f4f6', soluble: false }),
  silver: defineSubstance({ id: 'silver', formula: 'Ag', name: 'Silver', state: 'solid', color: '#6f7378', soluble: false }),
  chlorine: defineSubstance({ id: 'chlorine', formula: 'Cl2', name: 'Chlorine', state: 'gas', color: '#d6e6ab', soluble: false, hazard: 'toxic' }),

  copperOxide: defineSubstance({ id: 'copperOxide', formula: 'CuO', name: 'Copper(II) oxide', state: 'solid', color: '#33302f', soluble: false }),
  copperChloride: defineSubstance({ id: 'copperChloride', formula: 'CuCl2', name: 'Copper(II) chloride', state: 'aqueous', color: '#3f9fa8', soluble: true }),

  // ---- Ch 2: acids, bases and salts ----

  zinc: defineSubstance({ id: 'zinc', formula: 'Zn', name: 'Zinc', state: 'solid', color: '#9aa0a8', soluble: false }),
  sulfuricAcid: defineSubstance({ id: 'sulfuricAcid', formula: 'H2SO4', name: 'Sulphuric acid', state: 'aqueous', color: '#f2f6fb', soluble: true, hazard: 'corrosive' }),
  zincSulfate: defineSubstance({ id: 'zincSulfate', formula: 'ZnSO4', name: 'Zinc sulphate', state: 'aqueous', color: '#f2f6fb', soluble: true }),

  copperSulfateHydrate: defineSubstance({
    id: 'copperSulfateHydrate',
    formula: 'CuSO4.5H2O',
    name: 'Blue vitriol (hydrated copper sulphate)',
    state: 'solid',
    color: '#2f6fd6',
    soluble: false, // as crystals in a dry dish; the water of crystallisation is the point
  }),
  copperSulfateAnhydrous: defineSubstance({
    id: 'copperSulfateAnhydrous',
    formula: 'CuSO4',
    name: 'Anhydrous copper sulphate',
    state: 'solid',
    color: '#eef0ee', // white — the whole observation of Activity 2.10
    soluble: false,
  }),

  plasterOfParis: defineSubstance({
    id: 'plasterOfParis',
    // Half a water per formula unit, so it is written for two of them.
    formula: '(CaSO4)2.H2O',
    name: 'Plaster of Paris',
    state: 'solid',
    color: '#f2f1ed',
    soluble: false,
  }),
  gypsum: defineSubstance({ id: 'gypsum', formula: 'CaSO4.2H2O', name: 'Gypsum', state: 'solid', color: '#eceae4', soluble: false }),

  // ---- Ch 3: metals and non-metals ----

  // Density 0.97 g/cm3, so it floats — and NCERT Activity 3.9 tells you to watch it do so.
  sodium: defineSubstance({ id: 'sodium', formula: 'Na', name: 'Sodium', state: 'solid', color: '#c8ccd2', soluble: false, floats: true, hazard: 'flammable' }),
  aluminium: defineSubstance({ id: 'aluminium', formula: 'Al', name: 'Aluminium', state: 'solid', color: '#a8adb5', soluble: false }),
  aluminiumOxide: defineSubstance({ id: 'aluminiumOxide', formula: 'Al2O3', name: 'Aluminium oxide', state: 'solid', color: '#eceef0', soluble: false }),

  // ---- Ch 4: carbon and its compounds ----

  methane: defineSubstance({ id: 'methane', formula: 'CH4', name: 'Methane', state: 'gas', color: '#e8eef6', soluble: false, hazard: 'flammable' }),
  chloromethane: defineSubstance({ id: 'chloromethane', formula: 'CH3Cl', name: 'Chloromethane', state: 'gas', color: '#e2ecdc', soluble: false }),
  ethanol: defineSubstance({ id: 'ethanol', formula: 'C2H5OH', name: 'Ethanol', state: 'liquid', color: '#f4f7fa', soluble: true, hazard: 'flammable' }),
  ethanoicAcid: defineSubstance({ id: 'ethanoicAcid', formula: 'CH3COOH', name: 'Ethanoic acid', state: 'liquid', color: '#f6f5ee', soluble: true }),
  ethylEthanoate: defineSubstance({ id: 'ethylEthanoate', formula: 'CH3COOC2H5', name: 'Ethyl ethanoate', state: 'liquid', color: '#f7f4e6', soluble: false }),

  oleicAcid: defineSubstance({ id: 'oleicAcid', formula: 'C17H33COOH', name: 'Oleic acid (in vegetable oil)', state: 'liquid', color: '#e8d47a', soluble: false }),
  stearicAcid: defineSubstance({ id: 'stearicAcid', formula: 'C17H35COOH', name: 'Stearic acid (in vegetable ghee)', state: 'solid', color: '#f2ead0', soluble: false }),
  sodiumStearate: defineSubstance({ id: 'sodiumStearate', formula: 'C17H35COONa', name: 'Sodium stearate (soap)', state: 'aqueous', color: '#f4f2e8', soluble: true }),
  calciumStearate: defineSubstance({
    id: 'calciumStearate',
    formula: '(C17H35COO)2Ca',
    name: 'Calcium stearate (scum)',
    state: 'solid',
    color: '#e4e0d2',
    soluble: false,
  }),
  calciumChloride: defineSubstance({ id: 'calciumChloride', formula: 'CaCl2', name: 'Calcium chloride (hardness in water)', state: 'aqueous', color: '#f2f6fb', soluble: true }),
};
