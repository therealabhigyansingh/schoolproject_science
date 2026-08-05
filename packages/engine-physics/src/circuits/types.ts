/**
 * Circuit model (PLAN.md §6.3). Deliberately a *tree* of series/parallel
 * groups rather than a general nodal-analysis netlist: every circuit in the
 * Class 10 syllabus reduces that way, a tree solves in one recursive pass with
 * no matrix algebra, and — the part that actually matters for teaching — the
 * reduction steps a tree makes explicit are exactly the steps a student is
 * being asked to perform by hand.
 *
 * The cost is that genuinely irreducible networks (a Wheatstone bridge) cannot
 * be expressed. That is out of syllabus; if it is ever needed, the escape
 * hatch is a nodal solver behind the same `solveCircuit()` signature, not a
 * change to how simulations describe circuits.
 */

export type ComponentType = 'resistor' | 'bulb' | 'switch' | 'ammeter' | 'voltmeter';

export interface CircuitComponent {
  readonly type: ComponentType;
  /** Shown on the schematic next to the symbol. */
  readonly label?: string;
  /** Resistance for `resistor` / `bulb`. Ignored by the other types, which have idealised resistances. */
  readonly ohms?: number;
  /** For `switch` only. An open switch is an infinite resistance, which the solver handles as a real value. */
  readonly closed?: boolean;
}

export type Network =
  | { readonly kind: 'component'; readonly id: string; readonly component: CircuitComponent }
  | { readonly kind: 'series'; readonly id: string; readonly children: readonly Network[] }
  | { readonly kind: 'parallel'; readonly id: string; readonly children: readonly Network[] };

export interface ElementSolution {
  readonly resistanceOhms: number;
  readonly currentA: number;
  readonly voltageV: number;
  /** I²R — drives bulb brightness and the heating-effect readout. */
  readonly powerW: number;
}

export interface CircuitSolution {
  readonly totalResistanceOhms: number;
  readonly totalCurrentA: number;
  /** Terminal voltage across the external network: emf − I·r. */
  readonly terminalVoltageV: number;
  /**
   * True when the external network offers no resistance at all, so current is
   * bounded only by the cell's internal resistance (or unbounded, if that is
   * zero too). Simulations surface this rather than rendering a nonsense
   * current — it is the whole point of the fuse/short-circuit demo.
   */
  readonly shortCircuit: boolean;
  /** Per `Network` node id — components and groups alike. */
  readonly elements: ReadonlyMap<string, ElementSolution>;
}

/** Idealised resistances for the components that don't carry an `ohms` value. */
export function componentResistance(component: CircuitComponent): number {
  switch (component.type) {
    case 'resistor':
    case 'bulb':
      return Math.max(0, component.ohms ?? 0);
    case 'switch':
      // An open switch is a genuine break in the circuit. Infinity is the
      // honest value and the solver's parallel/series maths handles it.
      return component.closed === false ? Number.POSITIVE_INFINITY : 0;
    case 'ammeter':
      return 0; // ideal: inserted in series, must not change the current it measures
    case 'voltmeter':
      return Number.POSITIVE_INFINITY; // ideal: connected in parallel, must draw no current
  }
}
