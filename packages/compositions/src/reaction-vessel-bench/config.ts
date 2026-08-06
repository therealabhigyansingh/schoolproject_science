/**
 * Reaction / vessel bench template (PLAN.md §6.2). Generalises the Phase 0
 * C-09 pilot (`DoubleDisplacementSim`): a catalog entry is a
 * `ReactionRegistry` entry (the chemistry) plus this config (which reagent
 * sliders to show, and how much of each). No new rendering code per
 * reaction — vessel appearance, precipitate/gas particle effects, and
 * controls all come from the template.
 */
export interface ReagentConfig {
  /** Must match a `ReactionSpecies.substanceId` in the target reaction's `reactants`. */
  readonly substanceId: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly default: number;
  readonly step?: number;
  readonly unit?: string;
}

export type VesselKind = 'beaker' | 'test-tube';

/**
 * What the vessel holds before anything reacts.
 *
 * `solid` is for the activities that heat a dry powder or crystal — ferrous
 * sulphate, lead nitrate, blue vitriol — where drawing a liquid fill would
 * misdescribe the contents of the tube, and where the gas given off escapes
 * from the mouth rather than bubbling up through a column of liquid.
 */
export type VesselContents = 'solution' | 'solid';

/**
 * What the sample is held in.
 *
 * `tongs` is for burning a strip of something in the open air over a burner —
 * Activity 1.1's magnesium ribbon. There is no vessel at all: a pair of tongs
 * holds the ribbon in the flame, and the product leaves as dense white fumes
 * rather than staying put to be looked at afterwards.
 */
export type SampleHolder = 'vessel' | 'tongs';

export interface ReactionVesselBenchConfig {
  readonly id: string;
  readonly title: string;
  /** Key into `REACTIONS` (`@sci/engine-chemistry`). */
  readonly reactionId: string;
  readonly vesselKind: VesselKind;
  /** Defaults to `solution`. */
  readonly contents?: VesselContents;
  /** Defaults to `vessel`. */
  readonly holder?: SampleHolder;
  /** One entry per reagent slider, in any order — matched to reactants by `substanceId`. */
  readonly reagents: readonly ReagentConfig[];
  /**
   * A reagent that is *not* in the vessel to start with, but poured in from
   * above when the action button is pressed. The reaction waits until the pour
   * has finished.
   *
   * Several activities are written as "take X, now add Y", and the adding is
   * half the point: slaking quicklime is a dish of dry white powder until water
   * goes in, and what a class is being asked to notice is that pouring water on
   * a powder makes it hot. Starting with both already mixed shows the result of
   * an experiment without the experiment.
   *
   * Any reagent can be the poured one — this is which, not whether.
   */
  readonly pouredReagentId?: string;
  /**
   * Label for the action button. Defaults to naming whatever the reaction
   * `requires` — "Light the burner", "Move it into the sunlight" — because a
   * reaction that will not go without heat should say so on the control that
   * starts it, rather than offering an unexplained "Mix".
   */
  readonly actionLabel?: string;
  /**
   * How long the reaction takes to run to completion once mixed, in seconds.
   * The reaction advances a slice of its extent per frame over this window, so
   * colour, turbidity and temperature all sweep continuously rather than
   * snapping — a slow reaction reads better on a smart board than an instant
   * one. Raise it for a dramatic colour change, lower it for a brisk one.
   */
  readonly reactionDurationS?: number;
}
