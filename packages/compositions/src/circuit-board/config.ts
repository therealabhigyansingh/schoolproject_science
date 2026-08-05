import type { Network } from '@sci/engine-physics';

/**
 * Circuit board template config (PLAN.md §6.3). A catalog entry supplies the
 * network topology as data plus which values the teacher may move; the
 * template owns solving, schematic drawing, charge-flow animation, controls
 * and readouts.
 *
 * Ohm's law, series, parallel, mixed networks and the heating effect are all
 * the *same* simulation with a different `network` — the differences a class
 * is being taught are differences in topology, which is exactly what this
 * config expresses.
 */

/** A resistance the teacher can move, bound to one component in the network. */
export interface AdjustableResistance {
  readonly componentId: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  /** Defaults to the component's own declared `ohms`. */
  readonly default?: number;
  readonly step?: number;
}

/** A switch the teacher can open and close. */
export interface SwitchToggle {
  readonly componentId: string;
  readonly label: string;
  readonly default?: boolean;
}

export type CircuitQuantity = 'current' | 'voltage' | 'power' | 'resistance';

/**
 * What to animate along the wires.
 *
 * `both` is the default because the *relationship* is the teaching point:
 * conventional current was defined as the flow of positive charge before
 * anyone knew what actually moves, so the electrons that really carry the
 * current in a metal drift the opposite way (NCERT §11.1). Seeing the two
 * streams pass each other in opposite directions makes that concrete in a way
 * a sentence in the textbook does not.
 */
export type FlowMode = 'electron' | 'conventional' | 'both';

export interface CircuitReadout {
  /** Any network node id — a component, a group, or the root for whole-circuit values. */
  readonly nodeId: string;
  readonly label: string;
  readonly quantity: CircuitQuantity;
}

export interface CircuitBoardConfig {
  readonly id: string;
  readonly title: string;
  /** The topology. Build it with the `series`/`parallel`/`resistor`/... helpers from `@sci/engine-physics`. */
  readonly network: Network;
  readonly emf: {
    readonly label?: string;
    readonly min: number;
    readonly max: number;
    readonly default: number;
    readonly step?: number;
  };
  /** Non-zero values make terminal voltage sag under load, and stop a closed switch reading as an infinite short. */
  readonly internalResistanceOhms?: number;
  readonly adjustable?: readonly AdjustableResistance[];
  readonly toggles?: readonly SwitchToggle[];
  /** Defaults to whole-circuit current, voltage and resistance if omitted. */
  readonly readouts?: readonly CircuitReadout[];
  /** Animated charge carriers along the wires, speed proportional to local current. Default true. */
  readonly showChargeFlow?: boolean;
  /** Which carriers to show on load. Defaults to `both`; the teacher can switch live. */
  readonly defaultFlowMode?: FlowMode;
  /** Extra note rendered under the schematic, e.g. what to watch for. */
  readonly hint?: string;
}
