import { describe, expect, it } from 'vitest';
import { balanceEquation, isBalanced } from './balanceEquation.js';

describe('balanceEquation', () => {
  it('balances 4Fe + 3O2 -> 2Fe2O3', () => {
    const result = balanceEquation(['Fe', 'O2'], ['Fe2O3']);
    expect(result?.reactantCoefficients).toEqual([4, 3]);
    expect(result?.productCoefficients).toEqual([2]);
  });

  it('balances the C-09 double displacement', () => {
    const result = balanceEquation(['Na2SO4', 'BaCl2'], ['BaSO4', 'NaCl']);
    expect(result?.reactantCoefficients).toEqual([1, 1]);
    expect(result?.productCoefficients).toEqual([1, 2]);
  });

  it('balances the C-08 displacement reaction', () => {
    const result = balanceEquation(['Fe', 'CuSO4'], ['FeSO4', 'Cu']);
    expect(result?.reactantCoefficients).toEqual([1, 1]);
    expect(result?.productCoefficients).toEqual([1, 1]);
  });

  it('balances combustion of methane', () => {
    const result = balanceEquation(['CH4', 'O2'], ['CO2', 'H2O']);
    expect(result?.reactantCoefficients).toEqual([1, 2]);
    expect(result?.productCoefficients).toEqual([1, 2]);
  });
});

describe('isBalanced', () => {
  it('confirms a correctly balanced equation', () => {
    expect(isBalanced(['Fe', 'O2'], [4, 3], ['Fe2O3'], [2])).toBe(true);
  });

  it('rejects an unbalanced equation', () => {
    expect(isBalanced(['Fe', 'O2'], [1, 1], ['Fe2O3'], [1])).toBe(false);
  });
});
