import { describe, expect, it } from 'vitest';
import { parseFormula } from './formula.js';

describe('parseFormula', () => {
  it('parses simple formulas', () => {
    expect(parseFormula('H2O')).toEqual({ H: 2, O: 1 });
    expect(parseFormula('NaCl')).toEqual({ Na: 1, Cl: 1 });
    expect(parseFormula('CO2')).toEqual({ C: 1, O: 2 });
  });

  it('treats an absent subscript as 1', () => {
    expect(parseFormula('NaOH')).toEqual({ Na: 1, O: 1, H: 1 });
  });

  it('parses multi-letter element symbols', () => {
    expect(parseFormula('CaCl2')).toEqual({ Ca: 1, Cl: 2 });
    expect(parseFormula('MgSO4')).toEqual({ Mg: 1, S: 1, O: 4 });
  });

  it('parses parenthesised groups with a multiplier', () => {
    expect(parseFormula('Ca(OH)2')).toEqual({ Ca: 1, O: 2, H: 2 });
    expect(parseFormula('Al2(SO4)3')).toEqual({ Al: 2, S: 3, O: 12 });
  });

  it('parses nested groups', () => {
    expect(parseFormula('Mg3(Al(OH)6)2')).toEqual({ Mg: 3, Al: 2, O: 12, H: 12 });
  });

  it('parses hydrates written with a literal dot', () => {
    expect(parseFormula('FeSO4.7H2O')).toEqual({ Fe: 1, S: 1, O: 11, H: 14 });
    expect(parseFormula('CuSO4.5H2O')).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
  });

  it('parses the C-09 pilot species', () => {
    expect(parseFormula('Na2SO4')).toEqual({ Na: 2, S: 1, O: 4 });
    expect(parseFormula('BaCl2')).toEqual({ Ba: 1, Cl: 2 });
    expect(parseFormula('BaSO4')).toEqual({ Ba: 1, S: 1, O: 4 });
  });
});
