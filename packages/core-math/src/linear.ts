/**
 * Dense linear algebra primitives shared by the chemistry balancer
 * (element-count matrix) and, later, the circuits nodal-analysis solver.
 * Deliberately minimal — this is not a general-purpose linear algebra
 * library, just what those two solvers need.
 */

export type Matrix = number[][];

/** Solves Ax = b via Gaussian elimination with partial pivoting. Mutates copies, not inputs. */
export function solveLinearSystem(a: Matrix, b: number[]): number[] | null {
  const n = a.length;
  const m = a.map((row, i) => [...row, b[i] as number]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(m[col]?.[col] ?? 0);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(m[r]?.[col] ?? 0);
      if (v > maxAbs) {
        maxAbs = v;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-10) return null; // singular

    if (pivotRow !== col) {
      const tmp = m[col] as number[];
      m[col] = m[pivotRow] as number[];
      m[pivotRow] = tmp;
    }

    const pivotRowArr = m[col] as number[];
    const pivot = pivotRowArr[col] as number;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const rowArr = m[r] as number[];
      const factor = (rowArr[col] as number) / pivot;
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        rowArr[c] = (rowArr[c] as number) - factor * (pivotRowArr[c] as number);
      }
    }
  }

  return m.map((row, i) => (row[n] as number) / (row[i] as number));
}

/**
 * Finds a basis vector for the null space of an (underdetermined) integer
 * matrix using rational Gaussian elimination, then scales it to the smallest
 * positive integer vector. This is exactly the "balance a chemical equation"
 * problem: element-count matrix * stoichiometric-coefficient vector = 0.
 *
 * Returns null if no non-trivial positive integer solution exists (e.g. the
 * equation as written cannot balance, which is treated as an authoring error
 * — see engine-chemistry's build-time validation).
 */
export function nullSpaceIntegerVector(matrix: Matrix): number[] | null {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  if (cols === 0) return null;

  // Work in exact fractions to avoid floating point drift on integer inputs.
  const m: Fraction[][] = matrix.map((row) => row.map((v) => frac(v, 1)));

  let pivotRow = 0;
  const pivotCols: number[] = [];
  for (let col = 0; col < cols && pivotRow < rows; col++) {
    let sel = -1;
    for (let r = pivotRow; r < rows; r++) {
      if (!isZero(m[r]?.[col] ?? frac(0, 1))) {
        sel = r;
        break;
      }
    }
    if (sel === -1) continue;

    const tmp = m[pivotRow] as Fraction[];
    m[pivotRow] = m[sel] as Fraction[];
    m[sel] = tmp;

    const pivotVal = m[pivotRow]?.[col] as Fraction;
    m[pivotRow] = (m[pivotRow] as Fraction[]).map((v) => fdiv(v, pivotVal));

    for (let r = 0; r < rows; r++) {
      if (r === pivotRow) continue;
      const factor = m[r]?.[col] as Fraction;
      if (isZero(factor)) continue;
      m[r] = (m[r] as Fraction[]).map((v, c) => fsub(v, fmul(factor, m[pivotRow]?.[c] as Fraction)));
    }

    pivotCols.push(col);
    pivotRow++;
  }

  const freeCols: number[] = [];
  for (let c = 0; c < cols; c++) {
    if (!pivotCols.includes(c)) freeCols.push(c);
  }
  if (freeCols.length === 0) return null; // only the trivial solution

  // Use the last free column, set it to 1, back-substitute the rest.
  const freeCol = freeCols[freeCols.length - 1] as number;
  const solution: Fraction[] = new Array(cols).fill(frac(0, 1));
  solution[freeCol] = frac(1, 1);

  for (let i = 0; i < pivotCols.length; i++) {
    const pc = pivotCols[i] as number;
    const coeff = m[i]?.[freeCol] as Fraction;
    solution[pc] = fneg(coeff);
  }

  const denominators = solution.map((f) => f.den);
  const lcmAll = denominators.reduce((acc, d) => lcm(acc, d), 1);
  const scaled = solution.map((f) => Math.round((f.num * lcmAll) / f.den));

  if (scaled.every((v) => v === 0)) return null;

  // Normalise sign so the leading non-zero coefficient is positive.
  const firstNonZero = scaled.find((v) => v !== 0) ?? 1;
  const sign = firstNonZero < 0 ? -1 : 1;
  const signed = scaled.map((v) => v * sign);

  const g = signed.reduce((acc, v) => gcd(acc, Math.abs(v)), 0);
  return g > 1 ? signed.map((v) => v / g) : signed;
}

// --- exact fraction arithmetic, kept private to this module ---

interface Fraction {
  readonly num: number;
  readonly den: number;
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a || 1;
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

function frac(num: number, den: number): Fraction {
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den);
  return g === 0 ? { num: 0, den: 1 } : { num: num / g, den: den / g };
}

function isZero(f: Fraction): boolean {
  return f.num === 0;
}

function fadd(a: Fraction, b: Fraction): Fraction {
  return frac(a.num * b.den + b.num * a.den, a.den * b.den);
}

function fsub(a: Fraction, b: Fraction): Fraction {
  return fadd(a, fneg(b));
}

function fmul(a: Fraction, b: Fraction): Fraction {
  return frac(a.num * b.num, a.den * b.den);
}

function fdiv(a: Fraction, b: Fraction): Fraction {
  return frac(a.num * b.den, a.den * b.num);
}

function fneg(a: Fraction): Fraction {
  return frac(-a.num, a.den);
}
