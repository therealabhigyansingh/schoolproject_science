import type { Reaction } from './types.js';

/**
 * The reaction data set. A chemistry teacher who has never seen TypeScript
 * can review (and eventually, via the Phase 3 authoring tool — PLAN.md
 * §11.2 — author) entries here directly. Every entry is validated at build
 * time by ReactionRegistry.test.ts: coefficients must balance, and every
 * referenced substance must exist in the Substance registry.
 */
export const REACTIONS: Record<string, Reaction> = {
  doubleDisplacementBariumSulfate: {
    id: 'doubleDisplacementBariumSulfate',
    name: 'Sodium sulfate + Barium chloride → Barium sulfate + Sodium chloride',
    ncertRef: 'Ch 1, Activity 1.9',
    reactants: [
      { substanceId: 'sodiumSulfate', coefficient: 1 },
      { substanceId: 'bariumChloride', coefficient: 1 },
    ],
    products: [
      { substanceId: 'bariumSulfate', coefficient: 1 },
      { substanceId: 'sodiumChloride', coefficient: 2 },
    ],
    effects: [{ type: 'precipitate', substanceId: 'bariumSulfate' }],
  },

  displacementCopperByIron: {
    id: 'displacementCopperByIron',
    name: 'Iron + Copper(II) sulfate → Iron(II) sulfate + Copper',
    ncertRef: 'Ch 1, Activity 1.10',
    reactants: [
      { substanceId: 'iron', coefficient: 1 },
      { substanceId: 'copperSulfate', coefficient: 1 },
    ],
    products: [
      { substanceId: 'ironSulfate', coefficient: 1 },
      { substanceId: 'copper', coefficient: 1 },
    ],
    effects: [{ type: 'colourChange', fromHex: '#2f6fd6', toHex: '#c7d9a8' }],
  },

  neutralisationHclNaoh: {
    id: 'neutralisationHclNaoh',
    name: 'Hydrochloric acid + Sodium hydroxide → Sodium chloride + Water',
    ncertRef: 'Ch 2, Activity 2.4',
    reactants: [
      { substanceId: 'hydrochloricAcid', coefficient: 1 },
      { substanceId: 'sodiumHydroxide', coefficient: 1 },
    ],
    products: [
      { substanceId: 'sodiumChloride', coefficient: 1 },
      { substanceId: 'water', coefficient: 1 },
    ],
    effects: [
      { type: 'tempDelta', celsius: 3 },
      // Phenolphthalein: pink in the alkali, colourless once the acid has
      // neutralised it. Both the salt and the water produced here are
      // colourless, so without an indicator this reaction has nothing to see.
      { type: 'indicator', name: 'Phenolphthalein', beforeHex: '#e8558f', afterHex: '#f2f6fb' },
      // Salt appearing and dissolving, NOT settling: NaCl is soluble, so it
      // goes straight into solution. Shown so that "a salt is produced" is
      // visible rather than only asserted by the readouts.
      { type: 'dissolvingProduct', substanceId: 'sodiumChloride' },
    ],
  },

  carbonateAcidCarbonDioxide: {
    id: 'carbonateAcidCarbonDioxide',
    name: 'Sodium carbonate + Hydrochloric acid → Sodium chloride + Water + Carbon dioxide',
    ncertRef: 'Ch 2, Activity 2.5',
    reactants: [
      { substanceId: 'sodiumCarbonate', coefficient: 1 },
      { substanceId: 'hydrochloricAcid', coefficient: 2 },
    ],
    products: [
      { substanceId: 'sodiumChloride', coefficient: 2 },
      { substanceId: 'water', coefficient: 1 },
      { substanceId: 'carbonDioxide', coefficient: 1 },
    ],
    effects: [
      { type: 'gasEvolved', substanceId: 'carbonDioxide' },
      { type: 'tempDelta', celsius: 1 },
    ],
  },
};
