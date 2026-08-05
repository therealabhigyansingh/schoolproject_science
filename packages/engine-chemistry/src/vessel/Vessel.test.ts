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

describe('Vessel.react — advancing in slices (how the animated bench runs a reaction)', () => {
  const reaction = REACTIONS.doubleDisplacementBariumSulfate as (typeof REACTIONS)[string];
  const exothermic = REACTIONS.neutralisationHclNaoh as (typeof REACTIONS)[string];

  function charged(r: typeof reaction, amounts: [string, number][]): Vessel {
    const vessel = new Vessel();
    for (const [id, mol] of amounts) vessel.add(id, mol);
    return vessel;
  }

  it('reaches the same composition whether reacted in one shot or in 180 slices', () => {
    const amounts: [string, number][] = [
      ['sodiumSulfate', 1.4],
      ['bariumChloride', 0.9],
    ];
    const oneShot = charged(reaction, amounts);
    oneShot.react(reaction);

    const sliced = charged(reaction, amounts);
    const target = sliced.maxExtentOf(reaction);
    for (let i = 0; i < 180; i++) sliced.react(reaction, target / 180);
    sliced.react(reaction); // final unbounded step mops up floating-point residue

    expect(sliced.amountOf('bariumSulfate')).toBeCloseTo(oneShot.amountOf('bariumSulfate'));
    expect(sliced.amountOf('sodiumChloride')).toBeCloseTo(oneShot.amountOf('sodiumChloride'));
    expect(sliced.amountOf('sodiumSulfate')).toBeCloseTo(oneShot.amountOf('sodiumSulfate'));
    expect(sliced.reactedExtentMol).toBeCloseTo(oneShot.reactedExtentMol);
  });

  it('reaches the same temperature sliced as in one shot, above and below the 1 mol clamp', () => {
    for (const mol of [0.4, 1, 2.5]) {
      const oneShot = charged(exothermic, [
        ['hydrochloricAcid', mol],
        ['sodiumHydroxide', mol],
      ]);
      oneShot.react(exothermic);

      const sliced = charged(exothermic, [
        ['hydrochloricAcid', mol],
        ['sodiumHydroxide', mol],
      ]);
      const target = sliced.maxExtentOf(exothermic);
      for (let i = 0; i < 90; i++) sliced.react(exothermic, target / 90);
      sliced.react(exothermic);

      expect(sliced.temperatureC).toBeCloseTo(oneShot.temperatureC);
    }
  });

  it('turbidity climbs monotonically as the reaction is advanced', () => {
    const vessel = charged(reaction, [
      ['sodiumSulfate', 1],
      ['bariumChloride', 1],
    ]);
    const target = vessel.maxExtentOf(reaction);
    let previous = vessel.appearance().turbidity;
    for (let i = 0; i < 20; i++) {
      vessel.react(reaction, target / 20);
      const now = vessel.appearance().turbidity;
      expect(now).toBeGreaterThanOrEqual(previous);
      previous = now;
    }
    expect(previous).toBeGreaterThan(0);
  });

  it('reports the limiting reagent without consuming anything', () => {
    const vessel = charged(reaction, [
      ['sodiumSulfate', 1],
      ['bariumChloride', 0.25],
    ]);
    expect(vessel.limitingReagentOf(reaction)).toBe('bariumChloride');
    expect(vessel.maxExtentOf(reaction)).toBeCloseTo(0.25);
    expect(vessel.amountOf('bariumChloride')).toBeCloseTo(0.25); // untouched
  });
});

describe('Vessel.appearance', () => {
  it('defaults to a neutral clear appearance when empty', () => {
    const vessel = new Vessel();
    const appearance = vessel.appearance();
    expect(appearance.turbidity).toBe(0);
    expect(appearance.totalMol).toBe(0);
    expect(appearance.precipitateColorHex).toBe('#ffffff');
  });

  it('sweeps the dissolved colour from reactant to product as a displacement proceeds', () => {
    const displacement = REACTIONS.displacementCopperByIron as (typeof REACTIONS)[string];
    const vessel = new Vessel();
    vessel.add('iron', 1);
    vessel.add('copperSulfate', 1);

    const start = vessel.appearance().fillColorHex;
    vessel.react(displacement, 0.5);
    const middle = vessel.appearance().fillColorHex;
    vessel.react(displacement);
    const end = vessel.appearance().fillColorHex;

    // Blue CuSO4 -> pale green FeSO4, via an intermediate that is neither.
    expect(middle).not.toBe(start);
    expect(middle).not.toBe(end);
    expect(end).not.toBe(start);
  });

  it('takes the suspended-cloud colour from the insoluble products themselves', () => {
    const displacement = REACTIONS.displacementCopperByIron as (typeof REACTIONS)[string];
    const vessel = new Vessel();
    vessel.add('iron', 1);
    vessel.add('copperSulfate', 1);
    vessel.react(displacement);
    // Copper is reddish-brown, so the cloud must not be reported as white.
    expect(vessel.appearance().precipitateColorHex).not.toBe('#ffffff');
  });

  it('does not treat a solid you added yourself as suspended precipitate', () => {
    const displacement = REACTIONS.displacementCopperByIron as (typeof REACTIONS)[string];
    const vessel = new Vessel();
    vessel.add('iron', 1); // filings dropped in, not precipitated out
    vessel.add('copperSulfate', 1);
    expect(vessel.precipitateMol()).toBe(0);
    expect(vessel.appearance().turbidity).toBe(0);

    vessel.react(displacement, 0.5);
    // Now copper HAS precipitated, so the liquid genuinely clouds.
    expect(vessel.appearance().turbidity).toBeGreaterThan(0);
  });
});
