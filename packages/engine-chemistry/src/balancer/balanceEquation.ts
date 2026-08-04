import { type Matrix, nullSpaceIntegerVector } from '@sci/core-math';
import { parseFormula } from '../substance/formula.js';

export interface BalanceResult {
  readonly reactantCoefficients: readonly number[];
  readonly productCoefficients: readonly number[];
}

/**
 * Balances a chemical equation given reactant and product formulas, via the
 * element-count null-space solver in @sci/core-math (Gaussian elimination
 * over exact fractions, scaled to the smallest positive integer vector).
 * Powers both the Ch 1 balancing tool (C-01) and the build-time validation
 * that every reaction in the registry actually balances (PLAN.md §9).
 */
export function balanceEquation(reactants: readonly string[], products: readonly string[]): BalanceResult | null {
  const reactantCounts = reactants.map(parseFormula);
  const productCounts = products.map(parseFormula);

  const elements = new Set<string>();
  for (const counts of [...reactantCounts, ...productCounts]) {
    for (const el of Object.keys(counts)) elements.add(el);
  }
  const elementList = [...elements];

  const matrix: Matrix = elementList.map((element) => [
    ...reactantCounts.map((counts) => counts[element] ?? 0),
    ...productCounts.map((counts) => -(counts[element] ?? 0)),
  ]);

  const coeffs = nullSpaceIntegerVector(matrix);
  if (!coeffs) return null;

  return {
    reactantCoefficients: coeffs.slice(0, reactants.length),
    productCoefficients: coeffs.slice(reactants.length),
  };
}

/** Verifies a specific set of coefficients actually balances every element — used to validate authored reaction data. */
export function isBalanced(reactants: readonly string[], reactantCoeffs: readonly number[], products: readonly string[], productCoeffs: readonly number[]): boolean {
  const totals: Record<string, number> = {};
  reactants.forEach((formula, i) => {
    const counts = parseFormula(formula);
    const coeff = reactantCoeffs[i] ?? 0;
    for (const [el, n] of Object.entries(counts)) totals[el] = (totals[el] ?? 0) + n * coeff;
  });
  products.forEach((formula, i) => {
    const counts = parseFormula(formula);
    const coeff = productCoeffs[i] ?? 0;
    for (const [el, n] of Object.entries(counts)) totals[el] = (totals[el] ?? 0) - n * coeff;
  });
  return Object.values(totals).every((n) => n === 0);
}
