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
    effects: [{ type: 'tempDelta', celsius: 3 }],
  },
};
