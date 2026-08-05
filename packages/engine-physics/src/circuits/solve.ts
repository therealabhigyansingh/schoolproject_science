import { type CircuitSolution, type ElementSolution, type Network, componentResistance } from './types.js';

/**
 * Equivalent resistance of a network. Series adds; parallel adds reciprocals.
 *
 * Infinities are load-bearing here, not edge cases to guard against: an open
 * switch or an ideal voltmeter *is* an infinite resistance, and letting it
 * flow through the arithmetic gives the physically right answer in both
 * positions — an open branch in series stops the whole circuit, while the same
 * branch in parallel simply contributes 0 to the conductance sum and is
 * ignored.
 */
export function equivalentResistance(network: Network): number {
  switch (network.kind) {
    case 'component':
      return componentResistance(network.component);
    case 'series': {
      let total = 0;
      for (const child of network.children) total += equivalentResistance(child);
      return total;
    }
    case 'parallel': {
      let conductance = 0;
      for (const child of network.children) {
        const r = equivalentResistance(child);
        if (r === 0) return 0; // a zero-resistance branch shorts out the whole group
        if (Number.isFinite(r)) conductance += 1 / r;
      }
      return conductance === 0 ? Number.POSITIVE_INFINITY : 1 / conductance;
    }
  }
}

/** Walks the tree recording what each node carries, given the current entering it. */
function distribute(network: Network, currentA: number, into: Map<string, ElementSolution>): void {
  const resistanceOhms = equivalentResistance(network);
  // An open branch carries no current, so its I·R product is 0 · Infinity —
  // NaN if computed naively. The voltage across it is the group voltage, but
  // recording 0 here is both harmless and what a readout should show.
  const voltageV = currentA === 0 || !Number.isFinite(resistanceOhms) ? 0 : currentA * resistanceOhms;
  into.set(network.id, {
    resistanceOhms,
    currentA,
    voltageV,
    powerW: currentA * voltageV,
  });

  if (network.kind === 'series') {
    // Same current through every element — the defining property being taught.
    for (const child of network.children) distribute(child, currentA, into);
    return;
  }
  if (network.kind === 'parallel') {
    // Same voltage across every branch; current divides in inverse proportion
    // to each branch's resistance — the other defining property being taught.
    const groupVoltage = voltageV;
    for (const child of network.children) {
      const branchR = equivalentResistance(child);
      let branchCurrent: number;
      if (!Number.isFinite(branchR)) {
        branchCurrent = 0; // open branch (or ideal voltmeter): draws nothing
      } else if (branchR === 0) {
        branchCurrent = currentA; // the shorting branch takes everything
      } else {
        branchCurrent = groupVoltage / branchR;
      }
      distribute(child, branchCurrent, into);
    }
  }
}

/**
 * Solves a circuit of one cell (`emfV`, optional internal resistance) driving
 * `network`, returning what every node carries.
 *
 * The result is a pure function of its inputs — no state, no time — so a
 * simulation can call it every frame as sliders move without any determinism
 * concerns.
 */
export function solveCircuit(network: Network, emfV: number, internalResistanceOhms = 0): CircuitSolution {
  const externalR = equivalentResistance(network);
  const totalR = externalR + Math.max(0, internalResistanceOhms);

  // Zero total resistance means unbounded current. Rather than propagate
  // Infinity (or NaN, via 0 · Infinity) into readouts and geometry, report it
  // as the distinct condition it is and let the simulation say "short circuit".
  const shortCircuit = totalR === 0 && emfV !== 0;
  const totalCurrentA = shortCircuit ? Number.POSITIVE_INFINITY : totalR === 0 ? 0 : emfV / totalR;

  const elements = new Map<string, ElementSolution>();
  if (Number.isFinite(totalCurrentA)) {
    distribute(network, totalCurrentA, elements);
  } else {
    // Still describe the topology so the schematic renders; just no numbers.
    distribute(network, 0, elements);
  }

  return {
    totalResistanceOhms: externalR,
    totalCurrentA,
    terminalVoltageV: Number.isFinite(totalCurrentA) ? emfV - totalCurrentA * Math.max(0, internalResistanceOhms) : 0,
    shortCircuit,
    elements,
  };
}

/** Convenience builders — keep catalog configs readable. */
export const series = (id: string, children: readonly Network[]): Network => ({ kind: 'series', id, children });
export const parallel = (id: string, children: readonly Network[]): Network => ({ kind: 'parallel', id, children });
export const resistor = (id: string, ohms: number, label?: string): Network => ({
  kind: 'component',
  id,
  component: { type: 'resistor', ohms, label },
});
export const bulb = (id: string, ohms: number, label?: string): Network => ({
  kind: 'component',
  id,
  component: { type: 'bulb', ohms, label },
});
export const switchComponent = (id: string, closed = true, label?: string): Network => ({
  kind: 'component',
  id,
  component: { type: 'switch', closed, label },
});
export const ammeter = (id: string, label = 'A'): Network => ({ kind: 'component', id, component: { type: 'ammeter', label } });
export const voltmeter = (id: string, label = 'V'): Network => ({ kind: 'component', id, component: { type: 'voltmeter', label } });

/** Every component node in the tree, in left-to-right schematic order. */
export function componentNodes(network: Network): readonly Network[] {
  if (network.kind === 'component') return [network];
  return network.children.flatMap(componentNodes);
}
