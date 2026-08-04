import { describe, expect, it } from 'vitest';
import { REACTIONS } from '../reactions/ReactionRegistry.js';
import { Vessel } from './Vessel.js';

describe('Vessel.react — C-09 double displacement (Na2SO4 + BaCl2 -> BaSO4 + NaCl)', () => {
  const reaction = REACTIONS.doubleDisplacementBariumSulfate as (typeof REACTIONS)[string];

  it('is limited by the smaller reactant amount (limiting reagent)', () => {
    const vessel = new Vessel();
    vessel.add('sodiumSulfate', 1);
    vessel.add('bariumChloride', 0.4);

    const { extentMol } = vessel.react(reaction);

    expect(extentMol).toBeCloseTo(0.4);
    expect(vessel.amountOf('sodiumSulfate')).toBeCloseTo(0.6); // 1 - 0.4 leftover
    expect(vessel.amountOf('bariumChloride')).toBeCloseTo(0); // fully consumed
  });

  it('produces products in the declared stoichiometric ratio', () => {
    const vessel = new Vessel();
    vessel.add('sodiumSulfate', 1);
    vessel.add('bariumChloride', 1);
    vessel.react(reaction);

    expect(vessel.amountOf('bariumSulfate')).toBeCloseTo(1);
    expect(vessel.amountOf('sodiumChloride')).toBeCloseTo(2); // coefficient 2
  });

  it('conserves total atoms: extent * coefficients matches consumption exactly, for randomised starting amounts', () => {
    for (const [a, b] of [
      [1, 1],
      [2, 0.5],
      [0.1, 5],
      [3.3, 3.3],
    ]) {
      const vessel = new Vessel();
      vessel.add('sodiumSulfate', a as number);
      vessel.add('bariumChloride', b as number);
      const { extentMol } = vessel.react(reaction);

      const expectedExtent = Math.min(a as number, b as number);
      expect(extentMol).toBeCloseTo(expectedExtent);
      expect(vessel.amountOf('bariumSulfate')).toBeCloseTo(extentMol);
      expect(vessel.amountOf('sodiumChloride')).toBeCloseTo(extentMol * 2);
    }
  });

  it('increases turbidity as the insoluble precipitate accumulates', () => {
    const vessel = new Vessel();
    const before = vessel.appearance().turbidity;

    vessel.add('sodiumSulfate', 1);
    vessel.add('bariumChloride', 1);
    const clearBeforeReacting = vessel.appearance().turbidity;

    vessel.react(reaction);
    const after = vessel.appearance().turbidity;

    expect(before).toBe(0);
    expect(clearBeforeReacting).toBe(0); // dissolved reactants alone are not turbid
    expect(after).toBeGreaterThan(clearBeforeReacting);
  });

  it('reacting twice in a row is a no-op once a reagent is exhausted', () => {
    const vessel = new Vessel();
    vessel.add('sodiumSulfate', 1);
    vessel.add('bariumChloride', 1);
    vessel.react(reaction);
    const { extentMol } = vessel.react(reaction);
    expect(extentMol).toBe(0);
  });
});

describe('Vessel.appearance', () => {
  it('defaults to a neutral clear appearance when empty', () => {
    const vessel = new Vessel();
    const appearance = vessel.appearance();
    expect(appearance.turbidity).toBe(0);
    expect(appearance.totalMol).toBe(0);
  });
});
