/**
 * The prepared drawings the anatomy viewer labels (PLAN.md §6.5).
 *
 * `tools/build-anatomy-plates.mjs` normalises the donated SVGs in `SVGS/` into
 * `apps/web/public/anatomy/` — giving each an explicit viewBox and removing the
 * drawing's own text, because the template supplies the labels. The viewBox
 * recorded here is the coordinate system a config's part positions are written
 * in, so it has to match what that script produces; `plates.test.ts` re-derives
 * it from the source files and fails if the two ever drift.
 */

export interface AnatomyPlate {
  /** File name under `SVGS/`. The build script reads this list to know what to prepare. */
  readonly source: string;
  /** Served from apps/web/public — see the build script. */
  readonly url: string;
  /** The drawing's own coordinate system: `[minX, minY, width, height]`. */
  readonly viewBox: readonly [number, number, number, number];
  /** Where the drawing came from, shown under every simulation that uses it. */
  readonly credit: string;
  /**
   * Also drop the drawing's `<rect>` elements when preparing it.
   *
   * Some of these diagrams drew a coloured card behind each of their labels.
   * Removing the text alone leaves the empty cards behind, which read as
   * mistakes once our own labels are placed elsewhere. Only set this where the
   * rectangles really are all label frames — on a drawing that uses rectangles
   * as anatomy, this would delete part of the picture.
   */
  readonly stripRects?: boolean;
  /**
   * The same, for drawings whose label frames are paths rather than rects:
   * drops every path with no curve in it and only a handful of points. Anatomy
   * is drawn with curves, so what this removes is boxes and ruled leader lines.
   */
  readonly stripBoxes?: boolean;
  /**
   * For drawings whose labels were converted to outlines before saving, so
   * there is no `<text>` left to remove. Drops the shapes that kept the
   * original type styling — see `stripGlyphs` in the build script.
   */
  readonly stripGlyphs?: boolean;
}

export const ANATOMY_PLATES = {
  heart: {
    source: 'Diagram_of_the_human_heart.svg',
    url: '/anatomy/heart.svg',
    viewBox: [52, 177, 642, 656],
    credit: 'Diagram of the human heart — Wikimedia Commons',
  },
  'digestive-system': {
    source: 'Digestive_system_diagram_en.svg',
    url: '/anatomy/digestive-system.svg',
    viewBox: [0, 0, 581.00001, 820.99997],
    credit: 'Digestive system diagram — Wikimedia Commons',
    // Its eight rectangles are all label cards; the organs are paths.
    stripRects: true,
  },
  'respiratory-system': {
    source: 'Respiratory_system_complete_en.svg',
    url: '/anatomy/respiratory-system.svg',
    viewBox: [0, 0, 907.08, 966.42],
    credit: 'Respiratory system diagram — Wikimedia Commons',
    // This one framed all 27 of its labels with ruled boxes rather than rects.
    stripBoxes: true,
  },
  nephron: {
    source: 'Nephron_illustration.svg',
    url: '/anatomy/nephron.svg',
    viewBox: [0, 0, 550.43848, 570.18085],
    credit: 'Nephron illustration — Wikimedia Commons',
  },
  brain: {
    source: 'Brain_human_sagittal_section.svg',
    url: '/anatomy/brain.svg',
    viewBox: [0, 0, 295.248, 326.109],
    credit: 'Human brain, sagittal section — Wikimedia Commons',
  },
  'endocrine-glands': {
    source: 'Endocrine_English.svg',
    url: '/anatomy/endocrine-glands.svg',
    viewBox: [0, 0, 262.54016, 258.57171],
    credit: 'Endocrine system diagram — Wikimedia Commons',
  },
  flower: {
    source: 'Mature_flower_diagram.svg',
    url: '/anatomy/flower.svg',
    viewBox: [0, 0, 692.57628, 399.92478],
    credit: 'Mature flower diagram — Wikimedia Commons',
  },
  leaf: {
    source: 'Leaf_Structure.svg',
    url: '/anatomy/leaf.svg',
    viewBox: [0, 0, 1200, 800],
    credit: 'Leaf structure — Wikimedia Commons',
  },
  'human-reproductive': {
    source: 'Male_and_female_anatomy.svg',
    url: '/anatomy/human-reproductive.svg',
    viewBox: [0, 0, 620, 289],
    credit: 'Male and female reproductive anatomy — Wikimedia Commons',
  },
  synapse: {
    source: 'Synapse_diag1.svg',
    url: '/anatomy/synapse.svg',
    viewBox: [0, 0, 551, 694],
    credit: 'Synapse diagram — Wikimedia Commons',
  },
  sarcomere: {
    source: 'Sarcomere.svg',
    url: '/anatomy/sarcomere.svg',
    viewBox: [-957, -1433, 18010, 13921],
    credit: 'Sarcomere, relaxed and contracted — Wikimedia Commons',
  },
  amoeba: {
    source: 'Amoeba_proteus_TK-UT.svg',
    url: '/anatomy/amoeba.svg',
    viewBox: [0, 0, 108.08643, 100.26047],
    credit: 'Amoeba proteus — Wikimedia Commons',
  },
  hydra: {
    source: 'Hydra.svg',
    url: '/anatomy/hydra.svg',
    viewBox: [0, 0, 278.99408, 326.28021],
    credit: 'Hydra — Wikimedia Commons',
  },
  'blood-vessels': {
    source: 'Blood_vessels-en.svg',
    url: '/anatomy/blood-vessels.svg',
    viewBox: [0, 0, 720, 496],
    credit: 'Artery, capillary and vein compared — Wikimedia Commons',
    // Its labels were outlined before saving; the type styling they kept is
    // what identifies them.
    stripGlyphs: true,
  },
  villus: {
    source: 'Intestinal_villus_simplified.svg',
    url: '/anatomy/villus.svg',
    viewBox: [0, 0, 323.12543, 411.28687],
    credit: 'Intestinal villus, simplified — Wikimedia Commons',
    stripGlyphs: true,
  },
  chloroplast: {
    source: 'Chloroplast.svg',
    url: '/anatomy/chloroplast.svg',
    viewBox: [0, 0, 1445, 732],
    credit: 'Chloroplast — Wikimedia Commons',
  },
} as const satisfies Record<string, AnatomyPlate>;

export type PlateId = keyof typeof ANATOMY_PLATES;

export function plateById(id: PlateId): AnatomyPlate {
  return ANATOMY_PLATES[id];
}
