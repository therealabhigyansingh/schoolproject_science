import type { PlateId } from './plates.js';

/**
 * Anatomy viewer template (PLAN.md §6.5). A prepared drawing plus a list of
 * the parts on it — which is what the great majority of the biology syllabus
 * asks for: name the parts of this thing, and say what each one does.
 *
 * Positions are written in the **plate's own coordinate system**, the viewBox
 * recorded in `plates.ts`. That is deliberate: the donated drawings carry their
 * own leader lines and label positions, so a part's coordinates can be read
 * straight off the source file rather than measured by eye against some stage
 * of ours. The template maps them onto the stage.
 */

export interface AnatomyPart {
  readonly id: string;
  /** The name a student is expected to learn — NCERT's word for it. */
  readonly name: string;
  /** The point on the drawing this part is, in plate coordinates. */
  readonly at: readonly [number, number];
  /**
   * One sentence on what it does, read aloud or hovered. This is the part of
   * an anatomy entry that actually teaches — a labelled diagram a class cannot
   * interrogate is a picture of a textbook page.
   */
  readonly note: string;
  /**
   * Where the label sits, in plate coordinates. Most of these drawings were
   * drawn with their labels somewhere sensible and a leader line already
   * pointing at the part; giving that same position back puts our label where
   * the artist put theirs, at the end of a line that is already drawn.
   */
  readonly labelAt?: readonly [number, number];
}

/**
 * Something moving through the drawing along a route: blood round the heart,
 * air down the airway, food along the gut, filtrate through a nephron.
 *
 * Most of these organs are only understandable as things with a direction —
 * "the right side pumps to the lungs" is a claim about where blood *goes*, and
 * a still diagram asks a class to take it on trust. The route is a polyline in
 * plate coordinates, traced along the vessel the drawing already shows.
 */
export interface AnatomyFlow {
  readonly id: string;
  /** Named in the caption, e.g. "Deoxygenated blood — body to lungs". */
  readonly label: string;
  /** The path it takes, in plate coordinates. Corners are fine; it is drawn as a smooth run. */
  readonly through: readonly (readonly [number, number])[];
  /**
   * What is travelling. Chosen from a small set rather than a free colour so
   * that every plate that shows blood shows it the same way — a class that has
   * seen the heart should read the same blue the same way in the lungs.
   */
  readonly carries: 'deoxygenated-blood' | 'oxygenated-blood' | 'air' | 'food' | 'filtrate' | 'water';
  /** Plate units per second. Defaults to a walking pace that suits most plates. */
  readonly speed?: number;
}

export interface AnatomyViewerConfig {
  readonly id: string;
  readonly title: string;
  readonly plate: PlateId;
  /**
   * Show only this rectangle of the plate, in plate coordinates. For drawings
   * that carry more than one subject (the male and female systems on one
   * sheet) or more detail than the syllabus wants.
   */
  readonly view?: readonly [number, number, number, number];
  readonly parts: readonly AnatomyPart[];
  /**
   * The order to walk the parts in when showing them one at a time. Defaults
   * to the order given. Worth setting where the parts form a sequence — the
   * path blood takes, the journey of a mouthful of food — because then
   * stepping through the diagram tells the story the chapter tells.
   */
  readonly walkOrder?: readonly string[];
  /**
   * What moves through this organ, if anything. A plate with no flows is a
   * still diagram and gets no playback controls — there would be nothing for
   * them to run.
   */
  readonly flows?: readonly AnatomyFlow[];
  /** Overrides the leader-line colour where a plate's own palette clashes. */
  readonly labelColor?: string;
  readonly hint?: string;
}
