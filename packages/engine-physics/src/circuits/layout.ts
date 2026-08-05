import type { CircuitComponent, Network } from './types.js';

/**
 * Turns a `Network` tree into schematic geometry (PLAN.md §6.3).
 *
 * Pure data in, pure data out — no SVG, no scene nodes, no simulation state.
 * The composition layer decides how to draw a resistor; this decides *where*
 * the resistor goes. Keeping the split here is what lets the same layout drive
 * the schematic, the charge-flow animation and the hit-testing without any of
 * them re-deriving positions.
 *
 * Series groups divide their box horizontally, parallel groups divide theirs
 * vertically, which is exactly how these circuits are drawn in the textbook.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PlacedComponent {
  readonly id: string;
  readonly component: CircuitComponent;
  /** Centre of the symbol. */
  readonly centre: Point;
  /** Symbol footprint, centred on `centre`. */
  readonly width: number;
  readonly height: number;
}

export interface WireSegment {
  readonly id: string;
  /**
   * Which network node's current flows along this wire. The animation reads
   * the solved current for this id to set the charge-dot speed, so a parallel
   * branch's wire animates at that branch's own current, not the total.
   */
  readonly carrierId: string;
  readonly from: Point;
  readonly to: Point;
}

export interface CircuitLayout {
  readonly components: readonly PlacedComponent[];
  readonly wires: readonly WireSegment[];
  /** Where the network as a whole connects to the rest of the loop. */
  readonly entry: Point;
  readonly exit: Point;
}

/** Symbol footprint. Every component draws into the same box so the schematic keeps a rhythm. */
export const SYMBOL_WIDTH = 46;
export const SYMBOL_HEIGHT = 22;

/** Minimum lead length either side of a symbol, so nothing is drawn touching a junction. */
const MIN_LEAD = 10;

function layoutInto(network: Network, box: Box, components: PlacedComponent[], wires: WireSegment[]): void {
  const midY = box.y + box.height / 2;

  if (network.kind === 'component') {
    const centre = { x: box.x + box.width / 2, y: midY };
    components.push({ id: network.id, component: network.component, centre, width: SYMBOL_WIDTH, height: SYMBOL_HEIGHT });
    const halfSymbol = Math.min(SYMBOL_WIDTH / 2, Math.max(0, box.width / 2 - MIN_LEAD));
    wires.push(
      { id: `${network.id}-lead-in`, carrierId: network.id, from: { x: box.x, y: midY }, to: { x: centre.x - halfSymbol, y: midY } },
      { id: `${network.id}-lead-out`, carrierId: network.id, from: { x: centre.x + halfSymbol, y: midY }, to: { x: box.x + box.width, y: midY } },
    );
    return;
  }

  if (network.kind === 'series') {
    // Weight each child's share of the width by how many components it holds,
    // so a 4-component branch beside a 1-component branch doesn't get squashed.
    const weights = network.children.map((child) => Math.max(1, countComponents(child)));
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let cursor = box.x;
    network.children.forEach((child, i) => {
      const share = (box.width * (weights[i] as number)) / totalWeight;
      layoutInto(child, { x: cursor, y: box.y, width: share, height: box.height }, components, wires);
      cursor += share;
    });
    return;
  }

  // Parallel: one row per branch, with vertical rails joining the row
  // centre-lines to the group's single entry and exit point.
  const rowHeight = box.height / network.children.length;
  const rowCentres: number[] = [];
  network.children.forEach((child, i) => {
    const rowY = box.y + rowHeight * i;
    rowCentres.push(rowY + rowHeight / 2);
    layoutInto(child, { x: box.x, y: rowY, width: box.width, height: rowHeight }, components, wires);
  });

  const top = Math.min(...rowCentres);
  const bottom = Math.max(...rowCentres);
  wires.push(
    { id: `${network.id}-rail-left`, carrierId: network.id, from: { x: box.x, y: top }, to: { x: box.x, y: bottom } },
    { id: `${network.id}-rail-right`, carrierId: network.id, from: { x: box.x + box.width, y: top }, to: { x: box.x + box.width, y: bottom } },
  );
}

/** How many component leaves a subtree holds — used to weight series width shares. */
export function countComponents(network: Network): number {
  if (network.kind === 'component') return 1;
  if (network.kind === 'series') return network.children.reduce((sum, c) => sum + countComponents(c), 0);
  // A parallel group is as wide as its widest branch, not the sum of them.
  return Math.max(1, ...network.children.map(countComponents));
}

/** Lays `network` out to fill `box`, left to right. */
export function layoutNetwork(network: Network, box: Box): CircuitLayout {
  const components: PlacedComponent[] = [];
  const wires: WireSegment[] = [];
  layoutInto(network, box, components, wires);
  const midY = box.y + box.height / 2;
  return {
    components,
    wires,
    entry: { x: box.x, y: midY },
    exit: { x: box.x + box.width, y: midY },
  };
}

/**
 * Closes the circuit: the network runs along the top, and the cell sits in the
 * bottom wire, giving the standard rectangular schematic every textbook uses.
 */
export interface LoopLayout {
  readonly network: CircuitLayout;
  /** Bottom-wire return path, split either side of the cell. */
  readonly returnWires: readonly WireSegment[];
  readonly cellCentre: Point;
}

export function layoutLoop(network: Network, frame: Box, networkHeight = 120): LoopLayout {
  const top: Box = { x: frame.x, y: frame.y, width: frame.width, height: networkHeight };
  const laid = layoutNetwork(network, top);
  const bottomY = frame.y + frame.height;
  const cellCentre = { x: frame.x + frame.width / 2, y: bottomY };

  // 'root' is the whole-network current: the return path always carries it.
  const carrierId = network.id;
  const returnWires: WireSegment[] = [
    { id: 'loop-right', carrierId, from: laid.exit, to: { x: frame.x + frame.width, y: bottomY } },
    { id: 'loop-bottom-right', carrierId, from: { x: frame.x + frame.width, y: bottomY }, to: { x: cellCentre.x + SYMBOL_WIDTH / 2, y: bottomY } },
    { id: 'loop-bottom-left', carrierId, from: { x: cellCentre.x - SYMBOL_WIDTH / 2, y: bottomY }, to: { x: frame.x, y: bottomY } },
    { id: 'loop-left', carrierId, from: { x: frame.x, y: bottomY }, to: laid.entry },
  ];

  return { network: laid, returnWires, cellCentre };
}
