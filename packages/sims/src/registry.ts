import type { RayOpticsBenchConfig, ReactionVesselBenchConfig } from '@sci/compositions';
import type { Explanation } from '@sci/ui';

export type TemplateName = 'ray-optics-bench' | 'reaction-vessel-bench';

export interface SimRegistryEntry {
  readonly id: string;
  readonly template: TemplateName;
  readonly config: RayOpticsBenchConfig | ReactionVesselBenchConfig;
  readonly explanation: Explanation;
}

/**
 * The registry of catalog entries that actually have a working simulation
 * wired up (PLAN.md §6, §7 — "available" tier in @sci/content's catalog).
 * Each entry is a config object against one of the two templates, plus a
 * teacher-facing explanation — no simulation-specific rendering code.
 */
export const SIM_REGISTRY: Record<string, SimRegistryEntry> = {
  'P-01': {
    id: 'P-01',
    template: 'ray-optics-bench',
    config: {
      id: 'P-01',
      title: 'Laws of Reflection — Plane Mirror',
      elementKind: 'plane-mirror',
      objectDistance: { min: 5, max: 60, default: 20 },
      objectHeight: { min: 2, max: 10, default: 5 },
    },
    explanation: {
      concept: 'A plane mirror always forms a virtual, erect image the same size as the object, as far behind the mirror as the object is in front of it.',
      keyPoints: [
        'The angle of incidence always equals the angle of reflection.',
        'The image is virtual — it cannot be caught on a screen — because the reflected rays only appear to meet behind the mirror.',
        'Image distance always equals object distance; magnification is always exactly 1.',
        'Move the object closer or farther and watch the image follow symmetrically.',
      ],
      ncertRef: 'NCERT Ch 9, §9.1, Fig 9.1',
    },
  },

  'P-02': {
    id: 'P-02',
    template: 'ray-optics-bench',
    config: {
      id: 'P-02',
      title: 'Concave & Convex Mirror Ray Diagram',
      elementKind: 'curved-mirror',
      curveType: 'concave',
      allowElementTypeToggle: true,
      focalLength: { min: 5, max: 30, default: 15 },
      objectDistance: { min: 5, max: 90, default: 45 },
      objectHeight: { min: 2, max: 10, default: 5 },
    },
    explanation: {
      concept: 'A concave mirror’s image changes character — real/virtual, erect/inverted, magnified/diminished — depending purely on where the object sits relative to the focus (F) and centre of curvature (C).',
      keyPoints: [
        'Object beyond C: real, inverted, diminished image between F and C.',
        'Object at C: real, inverted, same-size image at C.',
        'Object between C and F: real, inverted, magnified image beyond C.',
        'Object inside F: virtual, erect, magnified image behind the mirror.',
        'Switch to Convex to see why a convex mirror always gives a virtual, erect, diminished image — useful for a wide field of view.',
      ],
      formula: '1/v + 1/u = 1/f      m = −v/u',
      ncertRef: 'NCERT Ch 9, §9.2, Fig 9.7, Activity 9.5',
    },
  },

  'P-03': {
    id: 'P-03',
    template: 'ray-optics-bench',
    config: {
      id: 'P-03',
      title: 'Convex Mirror Ray Diagram',
      elementKind: 'curved-mirror',
      curveType: 'convex',
      allowElementTypeToggle: true,
      focalLength: { min: 5, max: 30, default: 15 },
      objectDistance: { min: 5, max: 90, default: 30 },
      objectHeight: { min: 2, max: 10, default: 5 },
    },
    explanation: {
      concept: 'A convex mirror always forms a virtual, erect, diminished image, no matter how close or far the object is — which is exactly why it is used for a wide field of view in vehicle mirrors.',
      keyPoints: [
        'The image is always between the pole and the focus, behind the mirror.',
        'The image gets smaller (more diminished) as the object moves farther away.',
        'Try switching to Concave to compare — a concave mirror\'s image type depends on object position; a convex mirror\'s never does.',
      ],
      formula: '1/v + 1/u = 1/f      m = −v/u',
      ncertRef: 'NCERT Ch 9, §9.2.1',
    },
  },

  'P-10': {
    id: 'P-10',
    template: 'ray-optics-bench',
    config: {
      id: 'P-10',
      title: 'Convex Lens Ray Diagram',
      elementKind: 'lens',
      curveType: 'convex',
      allowElementTypeToggle: true,
      focalLength: { min: 5, max: 30, default: 15 },
      objectDistance: { min: 5, max: 90, default: 30 },
      objectHeight: { min: 2, max: 10, default: 4 },
    },
    explanation: {
      concept: 'A convex (converging) lens forms the same sequence of image types as a concave mirror, but the image forms on the far side of the lens from the object, not the same side.',
      keyPoints: [
        'Object beyond 2F1: real, inverted, diminished image between F2 and 2F2.',
        'Object at 2F1: real, inverted, same-size image at 2F2.',
        'Object between F1 and the lens: virtual, erect, magnified image on the same side as the object — this is how a magnifying glass works.',
        'Compare the ray construction here with the mirror sim: parallel-ray and centre-ray rules look similar, but light now passes through the lens rather than bouncing back.',
      ],
      formula: '1/v − 1/u = 1/f      m = v/u',
      ncertRef: 'NCERT Ch 9, §9.3.4, Fig 9.16',
    },
  },

  'P-11': {
    id: 'P-11',
    template: 'ray-optics-bench',
    config: {
      id: 'P-11',
      title: 'Concave Lens Ray Diagram',
      elementKind: 'lens',
      curveType: 'concave',
      allowElementTypeToggle: true,
      focalLength: { min: 5, max: 30, default: 15 },
      objectDistance: { min: 5, max: 90, default: 30 },
      objectHeight: { min: 2, max: 10, default: 4 },
    },
    explanation: {
      concept: 'A concave (diverging) lens always forms a virtual, erect, diminished image on the same side as the object, no matter the object distance.',
      keyPoints: [
        'The image is always between the lens and its focus F1, on the object\'s side.',
        'This is used to correct short-sightedness (myopia) — see the Human Eye chapter.',
        'Compare with the convex lens: convex can produce either a real or virtual image; concave (diverging) never produces a real image.',
      ],
      formula: '1/v − 1/u = 1/f      m = v/u',
      ncertRef: 'NCERT Ch 9, Fig 9.17',
    },
  },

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
      actionLabel: 'Mix',
    },
    explanation: {
      concept: 'An acid and a base neutralise each other, producing a salt and water and releasing a small amount of heat.',
      keyPoints: [
        'HCl + NaOH → NaCl + H₂O — a neutralisation reaction.',
        'The temperature readout rises slightly — neutralisation is exothermic.',
        'Equal moles of a strong acid and a strong base neutralise completely, leaving a neutral salt solution.',
        'This is a simplified mix demonstration — a full titration with a live pH curve (dropwise addition) is a further extension, not modelled here.',
      ],
      ncertRef: 'NCERT Ch 2, §2.1.4',
    },
  },
};

export function getSimEntry(id: string): SimRegistryEntry | undefined {
  return SIM_REGISTRY[id];
}
