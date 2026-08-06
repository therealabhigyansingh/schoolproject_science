import type { MoleculeSkeleton } from '@sci/engine-chemistry';
import type { RangeSpec } from '../shared/range.js';

/**
 * Molecule bench template (PLAN.md §6.13). Draws a structure built from a
 * skeleton by `buildMolecule`, in either of the two ways Class 10 uses.
 *
 * The Ch 4 entries are all the same picture with different things adjustable:
 * catenation is a chain whose length you vary, saturation is the bond order on
 * that chain, isomerism is a fixed list of skeletons sharing one formula, and
 * the functional-group trainer is a chain with a group on the end. So they are
 * one template, and each entry says which of those controls to show.
 *
 * Crucially, no entry lists a hydrogen or a coordinate. Both come out of
 * valency and layout, which is why a chain-length slider can go from methane
 * to hexane without anybody drawing six molecules.
 */

/**
 * - `structural` draws bonds as lines: one, two or three of them.
 * - `electron-dot` draws the shared electrons themselves, as NCERT Fig 4.3–4.6
 *   does, which is the representation that makes a covalent bond look like
 *   sharing rather than like a stick.
 */
export type MoleculeRepresentation = 'structural' | 'electron-dot';

export interface MoleculeChoice {
  readonly value: string;
  readonly label: string;
  readonly skeleton: MoleculeSkeleton;
  /** Shown under the diagram while this one is selected. */
  readonly note?: string;
}

export interface MoleculeBenchConfig {
  readonly id: string;
  readonly title: string;
  /** A fixed set to choose between — the isomers of pentane, the covalent molecules of §4.1. */
  readonly molecules?: readonly MoleculeChoice[];
  /** Or a backbone whose length is a slider. */
  readonly chainLength?: RangeSpec;
  /** What the backbone is made of, when it is not carbon. */
  readonly element?: string;
  /** Offer single / double / triple for the first backbone bond. */
  readonly allowBondOrder?: boolean;
  /** Offer to close the chain into a ring. */
  readonly allowRing?: boolean;
  /** Offer a group to hang on the last backbone atom. */
  readonly groups?: readonly { readonly value: string; readonly label: string }[];
  readonly representation?: MoleculeRepresentation;
  /** Let the teacher switch between the two representations. */
  readonly allowRepresentationChoice?: boolean;
  readonly hint?: string;
}
