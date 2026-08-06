/**
 * Declarative reaction effects (PLAN.md §5.2): the renderer/particle system
 * maps each effect kind to a visual, so authoring a new NCERT reaction is
 * data entry, not code. This set covers what Cluster D (Ch 1-3) needs;
 * extend it as new reactions require a visual vocabulary it doesn't have
 * yet, rather than reaching for a one-off imperative special case.
 */
export type ReactionEffect =
  | { readonly type: 'precipitate'; readonly substanceId: string }
  /**
   * A **soluble** product forming and going into solution — specks that appear
   * in the liquid, drift down a little and dissolve away.
   *
   * Deliberately a different effect from `precipitate`, because the difference
   * is the chemistry being taught. Barium sulfate settles and stays because it
   * is insoluble; the sodium chloride from a neutralisation never forms a
   * solid at all. Rendering a soluble salt as settling grains would teach the
   * opposite of the distinction these two reactions exist to draw, so this
   * effect's particles carry a lifetime and are never allowed to accumulate.
   */
  | { readonly type: 'dissolvingProduct'; readonly substanceId: string }
  | { readonly type: 'gasEvolved'; readonly substanceId: string }
  /**
   * The mixture's own temperature change: **positive for exothermic**,
   * negative for endothermic.
   *
   * `celsius` is the change you would actually measure doing the activity at
   * the scale NCERT describes it — not a figure derived from ΔH, which would
   * need a solvent mass and a heat capacity the vessel does not model. So
   * neutralising 1 M acid with 1 M alkali is about +7 °C, not the +57 kJ/mol
   * the reaction releases. Reactions whose heat is real but too slow to feel
   * (iron rusting over days) or genuinely negligible (esterification) declare
   * nothing, and reactions held at a temperature by a burner use `runsAtC`
   * instead — both are documented at the reaction rather than left to be
   * inferred from an absence.
   */
  | { readonly type: 'tempDelta'; readonly celsius: number }
  | { readonly type: 'colourChange'; readonly fromHex: string; readonly toHex: string }
  /**
   * An indicator dissolved in the vessel, whose own colour tracks the reaction
   * rather than the mixture's composition.
   *
   * Kept separate from `colourChange` because it is not a property of the
   * products: an indicator is something you add to *see* a reaction that is
   * otherwise invisible, and it is not consumed, so it must not appear in
   * `reactants`/`products` or the balanced equation would be wrong. A
   * neutralisation is the case that needs this — the salt and water it makes
   * are both colourless, so without an indicator there is nothing to watch.
   */
  | { readonly type: 'indicator'; readonly name: string; readonly beforeHex: string; readonly afterHex: string }
  /**
   * The reaction burns: a bright flame at the sample, in its characteristic
   * colour.
   *
   * Separate from `tempDelta` because a flame is not just heat — magnesium's
   * dazzling white light is the observation Activity 1.1 is about, and the
   * thermit reaction's point is that it gets hot enough to melt iron. The
   * temperature rise is still declared separately where it matters.
   */
  | { readonly type: 'flame'; readonly colourHex: string }
  /**
   * A product that comes out **molten** — a glowing pool of it collecting in
   * the bottom of the vessel.
   *
   * Not the same claim as `flame` or `tempDelta`. The thermit reaction's whole
   * industrial point is that it releases enough heat to melt the iron it makes,
   * so the iron runs into the gap between two rails and freezes there. A flame
   * says "this burns"; a temperature says how hot; only this says the product
   * itself came out liquid, which is the reason the reaction is used at all.
   */
  | { readonly type: 'molten'; readonly substanceId: string }
  /**
   * The whole mixture **sets**: it stiffens through and hardens into one solid
   * mass of the named product.
   *
   * Emphatically not `precipitate`, which is the wrong picture for it. A
   * precipitate is a solid coming out of a solution and falling through it, so
   * it settles and leaves clear liquid above. Nothing settles when plaster of
   * Paris sets — the water is taken up into the crystal structure, the
   * interlocking crystals expand slightly, and the paste goes from wet to
   * rock-hard all the way through with no liquid left on top. Drawing that as
   * grains raining to the bottom of a beaker says the opposite of what the
   * substance is used for.
   */
  | { readonly type: 'sets'; readonly substanceId: string }
  /**
   * Something you smell rather than see. Several NCERT decompositions are
   * identified by odour — the burning-sulphur smell of the gases from ferrous
   * sulphate is how you know which they are — and a simulation that cannot
   * show it should at least say so rather than leave the observation out.
   */
  | { readonly type: 'odour'; readonly note: string }
  | { readonly type: 'crackling' };

/**
 * Something that has to be supplied for the reaction to go at all.
 *
 * NCERT writes these above the arrow, and they are the reason a decomposition
 * is a decomposition: ferrous sulphate crystals sit unchanged in a test tube
 * indefinitely until they are heated. Modelling them as a gate rather than as
 * a caption is what lets a student see that nothing happens until the burner
 * is lit.
 */
export type ReactionCondition = 'heat' | 'light' | 'electricity' | 'catalyst';

export interface ReactionSpecies {
  readonly substanceId: string;
  readonly coefficient: number;
}

export interface Reaction {
  readonly id: string;
  readonly name: string;
  readonly reactants: readonly ReactionSpecies[];
  readonly products: readonly ReactionSpecies[];
  /**
   * What has to be supplied before the reaction will go, and how it is
   * described above the arrow. `requires` gates the simulation; `conditions`
   * is the wording (`"heat"`, `"sunlight"`, `"nickel catalyst, 60 °C"`).
   */
  readonly requires?: ReactionCondition;
  readonly conditions?: readonly string[];
  /**
   * The temperature the mixture is actually held at while it is being heated,
   * in °C.
   *
   * Only meaningful with `requires: 'heat'`, and it is the reason those
   * reactions go at all: ferrous sulphate sits unchanged in a tube at room
   * temperature and decomposes at red heat. Without it a reaction driven by a
   * burner would report the room temperature it started from, which is the one
   * temperature it certainly is not at. Unlike `tempDelta` this is a level, not
   * a change — the burner supplies the heat and holds it there, and it falls
   * back towards the room once the burner is out.
   */
  readonly runsAtC?: number;
  readonly effects?: readonly ReactionEffect[];
  /** Which NCERT figure/activity this models — required for the accuracy review process (PLAN.md §9). */
  readonly ncertRef: string;
}
