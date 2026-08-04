/**
 * Recursive-descent parser for chemical formulas, supporting nested
 * parentheses with multipliers (e.g. `Ca(OH)2`, `Al2(SO4)3`) and hydrates
 * written with a literal dot (e.g. `FeSO4.7H2O`). This is the shared
 * primitive behind both the balancer (element-count matrix) and any
 * simulation that needs to know "what elements does this substance
 * contain" without hand-maintaining a parallel data structure per formula.
 */
export type ElementCounts = Readonly<Record<string, number>>;

class FormulaParseError extends Error {
  constructor(formula: string, message: string) {
    super(`Cannot parse formula "${formula}": ${message}`);
    this.name = 'FormulaParseError';
  }
}

export function parseFormula(formula: string): ElementCounts {
  const segments = formula.split('.').map((s) => s.trim());
  const total: Record<string, number> = {};

  for (const segment of segments) {
    // A leading integer on a hydrate segment (e.g. the "7" in "7H2O") scales the whole segment.
    const leadingMultiplierMatch = segment.match(/^(\d+)(.*)$/);
    const multiplier = leadingMultiplierMatch ? Number(leadingMultiplierMatch[1]) : 1;
    const body = leadingMultiplierMatch ? (leadingMultiplierMatch[2] as string) : segment;
    if (!body) continue;

    const counts = parseGroup(body, formula);
    for (const [element, count] of Object.entries(counts)) {
      total[element] = (total[element] ?? 0) + count * multiplier;
    }
  }

  return total;
}

function parseGroup(input: string, originalFormula: string): Record<string, number> {
  let index = 0;

  function parseNumber(): number {
    const start = index;
    while (index < input.length && /\d/.test(input[index] as string)) index++;
    if (index === start) return 1;
    return Number(input.slice(start, index));
  }

  function parseElementSymbol(): string {
    const start = index;
    if (!/[A-Z]/.test(input[index] as string)) {
      throw new FormulaParseError(originalFormula, `expected an element symbol at position ${index}`);
    }
    index++;
    while (index < input.length && /[a-z]/.test(input[index] as string)) index++;
    return input.slice(start, index);
  }

  function parseTerm(counts: Record<string, number>): void {
    const char = input[index];
    if (char === '(' || char === '[') {
      const closer = char === '(' ? ')' : ']';
      index++;
      const inner: Record<string, number> = {};
      while (index < input.length && input[index] !== closer) {
        parseTerm(inner);
      }
      if (input[index] !== closer) {
        throw new FormulaParseError(originalFormula, `unbalanced "${char}"`);
      }
      index++;
      const multiplier = parseNumber();
      for (const [el, count] of Object.entries(inner)) {
        counts[el] = (counts[el] ?? 0) + count * multiplier;
      }
      return;
    }

    const element = parseElementSymbol();
    const count = parseNumber();
    counts[element] = (counts[element] ?? 0) + count;
  }

  const counts: Record<string, number> = {};
  while (index < input.length) {
    parseTerm(counts);
  }
  return counts;
}
