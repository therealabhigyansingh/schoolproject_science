import type { RangeSpec } from '../shared/range.js';

/**
 * Eye bench template (PLAN.md §6.11). The human eye as an optical system: a
 * lens of adjustable power throwing an image onto a retina at a fixed
 * distance.
 *
 * All of Ch 10's vision entries are that one system in different conditions.
 * Accommodation is the eye changing its own lens power to keep the image on
 * the retina. Myopia is an eyeball too long for its lens, so distant objects
 * focus in front of the retina. Hypermetropia is the opposite. Each correction
 * is a spectacle lens added in front, whose power adds to the eye's. So the
 * template models power, and each entry is a set of defaults.
 */

export type EyeCondition = 'normal' | 'myopia' | 'hypermetropia' | 'presbyopia';

export interface EyeBenchConfig {
  readonly id: string;
  readonly title: string;
  readonly condition: EyeCondition;
  /** Distance of the object being looked at, in cm. */
  readonly objectDistance?: RangeSpec;
  /** Spectacle lens power in dioptres. Omit for entries with no correction to apply. */
  readonly correctionPower?: RangeSpec;
  /** Show the labelled anatomy (cornea, iris, lens, retina, optic nerve). Default true. */
  readonly showAnatomy?: boolean;
  /** Let the eye accommodate — i.e. adjust its own lens to focus. Default true for a normal eye. */
  readonly allowAccommodation?: boolean;
  readonly hint?: string;
}
