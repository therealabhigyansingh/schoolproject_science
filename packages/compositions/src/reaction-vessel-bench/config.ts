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

export interface ReactionVesselBenchConfig {
  readonly id: string;
  readonly title: string;
  /** Key into `REACTIONS` (`@sci/engine-chemistry`). */
  readonly reactionId: string;
  readonly vesselKind: VesselKind;
  /** One entry per reagent slider, in any order — matched to reactants by `substanceId`. */
  readonly reagents: readonly ReagentConfig[];
  readonly actionLabel?: string;
}
