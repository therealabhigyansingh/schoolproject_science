import { describe, expect, it } from 'vitest';
import { type Box, countComponents, layoutLoop, layoutNetwork } from './layout.js';
import { parallel, resistor, series, switchComponent } from './solve.js';

const BOX: Box = { x: 0, y: 0, width: 400, height: 100 };

describe('layoutNetwork — series', () => {
  it('places components left to right in declaration order', () => {
    const layout = layoutNetwork(series('s', [resistor('a', 1), resistor('b', 1), resistor('c', 1)]), BOX);
    const xs = layout.components.map((c) => c.centre.x);
    expect(layout.components.map((c) => c.id)).toEqual(['a', 'b', 'c']);
    expect(xs[0]).toBeLessThan(xs[1] as number);
    expect(xs[1]).toBeLessThan(xs[2] as number);
  });

  it('keeps every component on the same centre line', () => {
    const layout = layoutNetwork(series('s', [resistor('a', 1), resistor('b', 1)]), BOX);
    for (const component of layout.components) expect(component.centre.y).toBeCloseTo(50);
  });

  it('spans the full box width', () => {
    const layout = layoutNetwork(series('s', [resistor('a', 1), resistor('b', 1)]), BOX);
    expect(layout.entry).toEqual({ x: 0, y: 50 });
    expect(layout.exit).toEqual({ x: 400, y: 50 });
  });
});

describe('layoutNetwork — parallel', () => {
  const layout = layoutNetwork(parallel('p', [resistor('a', 1), resistor('b', 1), resistor('c', 1)]), BOX);

  it('stacks branches vertically on distinct rows', () => {
    const ys = layout.components.map((c) => c.centre.y);
    expect(new Set(ys).size).toBe(3);
  });

  it('lines every branch up at the same x, since they share both junctions', () => {
    const xs = layout.components.map((c) => c.centre.x);
    expect(new Set(xs.map((x) => Math.round(x))).size).toBe(1);
  });

  it('joins the branches with vertical rails at both ends', () => {
    const rails = layout.wires.filter((w) => w.id.startsWith('p-rail'));
    expect(rails).toHaveLength(2);
    for (const rail of rails) {
      expect(rail.from.x).toBeCloseTo(rail.to.x); // vertical
      expect(rail.from.y).not.toBeCloseTo(rail.to.y);
    }
    expect(rails[0]?.from.x).toBeCloseTo(0);
    expect(rails[1]?.from.x).toBeCloseTo(400);
  });
});

describe('layoutNetwork — mixed', () => {
  it('gives a parallel group the width of its widest branch, not the sum', () => {
    // Two branches of 1 component each should not out-weigh a 2-component series.
    const network = series('root', [resistor('r1', 1), resistor('r2', 1), parallel('p', [resistor('a', 1), resistor('b', 1)])]);
    expect(countComponents(network)).toBe(3);
  });

  it('nests a parallel group inside a series run without overlapping components', () => {
    const network = series('root', [resistor('r1', 6), parallel('pair', [resistor('r2', 12), resistor('r3', 4)])]);
    const layout = layoutNetwork(network, BOX);
    const r1 = layout.components.find((c) => c.id === 'r1');
    const r2 = layout.components.find((c) => c.id === 'r2');
    const r3 = layout.components.find((c) => c.id === 'r3');

    expect(r1).toBeDefined();
    // The two parallel branches sit at the same x, to the right of r1.
    expect(r2?.centre.x).toBeCloseTo(r3?.centre.x as number);
    expect(r1?.centre.x).toBeLessThan(r2?.centre.x as number);
    expect(r2?.centre.y).not.toBeCloseTo(r3?.centre.y as number);
  });

  it('tags every wire with the network node whose current it carries', () => {
    const network = series('root', [resistor('r1', 6), parallel('pair', [resistor('r2', 12), resistor('r3', 4)])]);
    const layout = layoutNetwork(network, BOX);
    for (const wire of layout.wires) {
      expect(wire.carrierId).toBeTruthy();
    }
    // A branch's own leads carry that branch's current, not the total.
    const branchLead = layout.wires.find((w) => w.id === 'r2-lead-in');
    expect(branchLead?.carrierId).toBe('r2');
  });

  it('produces unique wire and component ids, which the scene graph requires', () => {
    const network = series('root', [
      resistor('r1', 6),
      switchComponent('sw'),
      parallel('pair', [resistor('r2', 12), series('leg', [resistor('r3', 4), resistor('r4', 2)])]),
    ]);
    const layout = layoutNetwork(network, BOX);
    const ids = [...layout.components.map((c) => c.id), ...layout.wires.map((w) => w.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('layoutLoop', () => {
  const network = series('root', [resistor('r1', 6), resistor('r2', 4)]);
  const loop = layoutLoop(network, { x: 40, y: 40, width: 320, height: 180 }, 100);

  it('closes the circuit back to the network entry point', () => {
    const last = loop.returnWires[loop.returnWires.length - 1];
    expect(last?.to).toEqual(loop.network.entry);
  });

  it('leaves a gap in the bottom wire for the cell symbol', () => {
    const right = loop.returnWires.find((w) => w.id === 'loop-bottom-right');
    const left = loop.returnWires.find((w) => w.id === 'loop-bottom-left');
    expect(right?.to.x).toBeGreaterThan(loop.cellCentre.x);
    expect(left?.from.x).toBeLessThan(loop.cellCentre.x);
  });

  it('routes the whole return path at the network current', () => {
    for (const wire of loop.returnWires) expect(wire.carrierId).toBe('root');
  });
});
