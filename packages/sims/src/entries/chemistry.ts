import type { SimRegistryEntry } from './types.js';

/**
 * Ch 1-3 — wet-lab reactions, all against the reaction/vessel bench template.
 * Adding another is a `ReactionRegistry` entry plus a config object.
 */
export const CHEMISTRY_ENTRIES: Record<string, SimRegistryEntry> = {
  'C-08': {
    id: 'C-08',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-08',
      title: 'Displacement — Iron and Copper Sulphate',
      reactionId: 'displacementCopperByIron',
      vesselKind: 'test-tube',
      // The slowest of the three: the blue-to-green sweep IS the lesson here,
      // so give the class time to watch it happen.
      reactionDurationS: 6,
      reagents: [
        { substanceId: 'iron', label: 'Iron filings', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'copperSulfate', label: 'Copper sulfate solution', min: 0.2, max: 2, default: 0.8, unit: 'mol' },
      ],
      actionLabel: 'Add iron',
    },
    explanation: {
      concept: 'Iron is more reactive than copper, so it displaces copper from copper sulfate solution — the blue solution fades as pale green iron(II) sulfate forms, and copper deposits on the iron.',
      keyPoints: [
        'Fe + CuSO₄ → FeSO₄ + Cu — a single displacement reaction.',
        'The blue-to-pale-green colour change is the visible evidence the reaction happened.',
        'This only works because iron is higher than copper in the reactivity series.',
        'Adjust the amounts and watch which reagent runs out first (the limiting reagent) control how much reaction occurs.',
      ],
      ncertRef: 'NCERT Ch 1, Activity 1.10',
    },
  },

  'C-09': {
    id: 'C-09',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-09',
      title: 'Double Displacement — Barium Sulphate Precipitate',
      reactionId: 'doubleDisplacementBariumSulfate',
      vesselKind: 'beaker',
      // Precipitate grains keep settling after the reaction finishes, so the
      // formation itself can be brisk without the demo feeling abrupt.
      reactionDurationS: 3.5,
      reagents: [
        { substanceId: 'sodiumSulfate', label: 'Sodium sulfate (Na₂SO₄)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'bariumChloride', label: 'Barium chloride (BaCl₂)', min: 0.2, max: 2, default: 0.6, unit: 'mol' },
      ],
    },
    explanation: {
      concept: 'When sodium sulfate and barium chloride solutions mix, their ions swap partners: the barium and sulfate ions combine into an insoluble white precipitate, while sodium and chloride stay dissolved.',
      keyPoints: [
        'Na₂SO₄ + BaCl₂ → BaSO₄↓ + 2 NaCl — a double displacement (precipitation) reaction.',
        'Barium sulfate is insoluble, so it separates out as a solid — you can watch the particles settle to the bottom.',
        'Sodium chloride stays dissolved, so the liquid never fully clears even after the solid settles.',
        'Change the reagent amounts and see how the amount of precipitate is capped by whichever reagent is smaller (the limiting reagent).',
      ],
      ncertRef: 'NCERT Ch 1, Activity 1.9',
    },
  },

  'C-15': {
    id: 'C-15',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-15',
      title: 'Metal Carbonate + Acid → Carbon Dioxide',
      reactionId: 'carbonateAcidCarbonDioxide',
      vesselKind: 'test-tube',
      // Brisk: the fizzing is the whole point and a slow trickle of bubbles
      // reads as a rendering fault rather than as a vigorous reaction.
      reactionDurationS: 4,
      reagents: [
        { substanceId: 'sodiumCarbonate', label: 'Sodium carbonate (Na₂CO₃)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'hydrochloricAcid', label: 'Hydrochloric acid (HCl)', min: 0.2, max: 2, default: 1.6, unit: 'mol' },
      ],
      actionLabel: 'Add the acid',
    },
    explanation: {
      concept: 'Any carbonate reacts with a dilute acid to give a salt, water and carbon dioxide gas — which is why the mixture fizzes vigorously.',
      keyPoints: [
        'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑ — note the two moles of acid needed per mole of carbonate.',
        'The bubbles are carbon dioxide. Passing them through limewater turns it milky, which is the standard test for CO₂.',
        'This fizzing is how you tell a carbonate from other salts, and it is the reaction behind baking soda in a cake and in a fire extinguisher.',
        'Reduce the acid and the bubbling stops early — the acid becomes the limiting reagent and some carbonate is left unreacted.',
      ],
      ncertRef: 'NCERT Ch 2, Activity 2.5',
    },
  },

  'C-16': {
    id: 'C-16',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-16',
      title: 'Neutralisation — Acid + Base',
      reactionId: 'neutralisationHclNaoh',
      vesselKind: 'beaker',
      // Nothing changes colour here — the temperature readout climbing is the
      // whole demonstration, so it needs to be slow enough to read as it moves.
      reactionDurationS: 5,
      reagents: [
        { substanceId: 'hydrochloricAcid', label: 'Hydrochloric acid (HCl)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'sodiumHydroxide', label: 'Sodium hydroxide (NaOH)', min: 0.2, max: 2, default: 1, unit: 'mol' },
      ],
      actionLabel: 'Add the acid',
    },
    explanation: {
      concept: 'An acid and a base neutralise each other, producing a salt and water and releasing a small amount of heat.',
      keyPoints: [
        'HCl + NaOH → NaCl + H₂O — a neutralisation reaction.',
        'Both products are colourless, so the reaction is invisible on its own. The pink you see is phenolphthalein, an indicator added to the alkali; it turns colourless the moment the base is used up.',
        'Specks of salt appear through the liquid and dissolve away instead of sinking. Sodium chloride is soluble, so no solid ever forms — compare the barium sulfate simulation, where the product is insoluble and settles into a layer on the bottom.',
        'The temperature readout rises slightly — neutralisation is exothermic.',
        'Equal moles of a strong acid and a strong base neutralise completely, leaving a neutral salt solution.',
        'Note that nothing fizzes here: an acid and an alkali produce only a salt and water. Bubbling means a carbonate or a metal is involved instead.',
        'This is a simplified mix demonstration — a full titration with a live pH curve (dropwise addition) is a further extension, not modelled here.',
      ],
      ncertRef: 'NCERT Ch 2, §2.1.4',
    },
  },
};
