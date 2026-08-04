/**
 * Declarative reaction effects (PLAN.md §5.2): the renderer/particle system
 * maps each effect kind to a visual, so authoring a new NCERT reaction is
 * data entry, not code. This set covers what Cluster D (Ch 1-3) needs;
 * extend it as new reactions require a visual vocabulary it doesn't have
 * yet, rather than reaching for a one-off imperative special case.
 */
export type ReactionEffect =
  | { readonly type: 'precipitate'; readonly substanceId: string }
  | { readonly type: 'gasEvolved'; readonly substanceId: string }
  | { readonly type: 'tempDelta'; readonly celsius: number }
  | { readonly type: 'colourChange'; readonly fromHex: string; readonly toHex: string }
  | { readonly type: 'crackling' };

export interface ReactionSpecies {
  readonly substanceId: string;
  readonly coefficient: number;
}

export interface Reaction {
  readonly id: string;
  readonly name: string;
  readonly reactants: readonly ReactionSpecies[];
  readonly products: readonly ReactionSpecies[];
  readonly conditions?: readonly string[];
  readonly effects?: readonly ReactionEffect[];
  /** Which NCERT figure/activity this models — required for the accuracy review process (PLAN.md §9). */
  readonly ncertRef: string;
}
