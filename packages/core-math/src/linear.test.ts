import { describe, expect, it } from 'vitest';
import { nullSpaceIntegerVector, solveLinearSystem } from './linear.js';

describe('solveLinearSystem', () => {
  it('solves a simple 2x2 system', () => {
    // x + y = 5, x - y = 1  =>  x=3, y=2
    const solution = solveLinearSystem(
      [
        [1, 1],
        [1, -1],
      ],
      [5, 1],
    );
    expect(solution?.[0]).toBeCloseTo(3);
    expect(solution?.[1]).toBeCloseTo(2);
  });

  it('returns null for a singular matrix', () => {
    const solution = solveLinearSystem(
      [
        [1, 2],
        [2, 4],
      ],
      [1, 2],
    );
    expect(solution).toBeNull();
  });
});

describe('nullSpaceIntegerVector (chemical equation balancing)', () => {
  it('balances 4Fe + 3O2 -> 2Fe2O3', () => {
    // Columns: [Fe, O2, Fe2O3(negated, since it is on the product side)]
    // Rows: element counts for [Fe, O]
    const matrix = [
      [1, 0, -2],
      [0, 2, -3],
    ];
    const coeffs = nullSpaceIntegerVector(matrix);
    expect(coeffs).toEqual([4, 3, 2]);
  });

  it('balances H2 + O2 -> H2O', () => {
    // Columns: [H2, O2, H2O(negated)]. Rows: [H, O].
    const matrix = [
      [2, 0, -2],
      [0, 2, -1],
    ];
    const coeffs = nullSpaceIntegerVector(matrix);
    expect(coeffs).toEqual([2, 1, 2]);
  });

  it('balances the double displacement Na2SO4 + BaCl2 -> BaSO4 + NaCl (C-09 pilot)', () => {
    // Species order: [Na2SO4, BaCl2, BaSO4(neg), NaCl(neg)]
    // Elements: Na, S, O, Ba, Cl
    const matrix = [
      [2, 0, 0, -1], // Na
      [1, 0, -1, 0], // S
      [4, 0, -4, 0], // O
      [0, 1, -1, 0], // Ba
      [0, 2, 0, -1], // Cl
    ];
    const coeffs = nullSpaceIntegerVector(matrix);
    expect(coeffs).toEqual([1, 1, 1, 2]);
  });

  it('returns null when only the trivial all-zero solution exists', () => {
    // An overdetermined, inconsistent-for-balancing system (identity-like, full rank square).
    const matrix = [
      [1, 0],
      [0, 1],
    ];
    expect(nullSpaceIntegerVector(matrix)).toBeNull();
  });
});
