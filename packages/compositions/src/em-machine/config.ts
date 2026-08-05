import type { RangeSpec } from '../shared/range.js';

/**
 * Electromagnetic machine template (PLAN.md §6.12). The four Ch 12 machine
 * entries share one core: a conductor or coil in a magnetic field, with a
 * force, a torque or an induced emf depending on which way the causation runs.
 *
 * `force-on-conductor` and `motor` are the motor effect — current in a field
 * produces a force. `induction` and `generator` are its converse — motion in a
 * field produces a current. Building them as one template keeps the field
 * artwork, the coil, the galvanometer and the waveform trace in a single
 * place, and makes the symmetry between the two halves visible.
 */
export type MachineKind = 'force-on-conductor' | 'motor' | 'induction' | 'generator';

/**
 * How the coil is connected to the outside circuit.
 * - `split-ring` reverses the connection every half turn: a DC motor's
 *   commutator, and what makes a DC generator's output one-directional.
 * - `slip-ring` keeps the connection fixed, giving alternating current.
 */
export type RingKind = 'split-ring' | 'slip-ring';

export interface EmMachineConfig {
  readonly id: string;
  readonly title: string;
  readonly kind: MachineKind;
  /** Current through the conductor or coil, in amperes. Motor-effect entries only. */
  readonly current?: RangeSpec;
  /** Magnetic flux density, in arbitrary but consistent units. */
  readonly fieldStrength?: RangeSpec;
  /** Rotation rate, or the speed the magnet is moved at. */
  readonly speed?: RangeSpec;
  /** Number of turns on the coil — induction and generator entries. */
  readonly turns?: RangeSpec;
  /** Fixed ring type, or omit to offer the teacher a choice (the AC/DC comparison). */
  readonly ring?: RingKind;
  readonly allowRingChoice?: boolean;
  /** Offer a control to reverse the field or the current. Default true. */
  readonly allowReverse?: boolean;
  readonly hint?: string;
}
