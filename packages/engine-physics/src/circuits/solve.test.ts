import { describe, expect, it } from 'vitest';
import { ammeter, bulb, equivalentResistance, parallel, resistor, series, solveCircuit, switchComponent, voltmeter } from './solve.js';

const el = (solution: ReturnType<typeof solveCircuit>, id: string) => {
  const found = solution.elements.get(id);
  if (!found) throw new Error(`no solution recorded for "${id}"`);
  return found;
};

describe('equivalentResistance', () => {
  it('adds in series', () => {
    expect(equivalentResistance(series('s', [resistor('a', 5), resistor('b', 8), resistor('c', 12)]))).toBe(25);
  });

  it('adds reciprocals in parallel', () => {
    // NCERT §11.6.2 worked example: 5, 10 and 30 ohm in parallel -> 3 ohm.
    expect(equivalentResistance(parallel('p', [resistor('a', 5), resistor('b', 10), resistor('c', 30)]))).toBeCloseTo(3);
  });

  it('gives half the value for two equal resistors in parallel', () => {
    expect(equivalentResistance(parallel('p', [resistor('a', 6), resistor('b', 6)]))).toBeCloseTo(3);
  });

  it('is always lower than the smallest branch in parallel', () => {
    for (const [a, b] of [
      [1, 100],
      [4, 4],
      [0.5, 12],
      [33, 47],
    ]) {
      const combined = equivalentResistance(parallel('p', [resistor('a', a as number), resistor('b', b as number)]));
      expect(combined).toBeLessThan(Math.min(a as number, b as number));
    }
  });

  it('treats an open switch in series as an infinite resistance', () => {
    expect(equivalentResistance(series('s', [resistor('a', 10), switchComponent('sw', false)]))).toBe(Number.POSITIVE_INFINITY);
  });

  it('ignores an open branch in parallel', () => {
    const network = parallel('p', [resistor('a', 10), switchComponent('sw', false)]);
    expect(equivalentResistance(network)).toBeCloseTo(10);
  });
});

describe('solveCircuit — series (NCERT §11.6.1)', () => {
  // 5, 8 and 12 ohm in series across a 6 V battery.
  const network = series('s', [resistor('r1', 5), resistor('r2', 8), resistor('r3', 12)]);
  const solution = solveCircuit(network, 6);

  it('draws emf / total resistance', () => {
    expect(solution.totalResistanceOhms).toBe(25);
    expect(solution.totalCurrentA).toBeCloseTo(0.24);
  });

  it('passes the same current through every element', () => {
    expect(el(solution, 'r1').currentA).toBeCloseTo(0.24);
    expect(el(solution, 'r2').currentA).toBeCloseTo(0.24);
    expect(el(solution, 'r3').currentA).toBeCloseTo(0.24);
  });

  it('divides the voltage in proportion to resistance', () => {
    expect(el(solution, 'r1').voltageV).toBeCloseTo(1.2);
    expect(el(solution, 'r2').voltageV).toBeCloseTo(1.92);
    expect(el(solution, 'r3').voltageV).toBeCloseTo(2.88);
  });

  it('conserves energy: the element voltages sum to the supply voltage', () => {
    const sum = el(solution, 'r1').voltageV + el(solution, 'r2').voltageV + el(solution, 'r3').voltageV;
    expect(sum).toBeCloseTo(6);
  });
});

describe('solveCircuit — parallel (NCERT §11.6.2)', () => {
  // 5, 10 and 30 ohm in parallel across a 12 V battery.
  const network = parallel('p', [resistor('r1', 5), resistor('r2', 10), resistor('r3', 30)]);
  const solution = solveCircuit(network, 12);

  it('matches the textbook branch currents', () => {
    expect(el(solution, 'r1').currentA).toBeCloseTo(2.4);
    expect(el(solution, 'r2').currentA).toBeCloseTo(1.2);
    expect(el(solution, 'r3').currentA).toBeCloseTo(0.4);
    expect(solution.totalCurrentA).toBeCloseTo(4);
  });

  it('puts the same voltage across every branch', () => {
    expect(el(solution, 'r1').voltageV).toBeCloseTo(12);
    expect(el(solution, 'r2').voltageV).toBeCloseTo(12);
    expect(el(solution, 'r3').voltageV).toBeCloseTo(12);
  });

  it('conserves charge: the branch currents sum to the total', () => {
    const sum = el(solution, 'r1').currentA + el(solution, 'r2').currentA + el(solution, 'r3').currentA;
    expect(sum).toBeCloseTo(solution.totalCurrentA);
  });
});

describe('solveCircuit — mixed network (Fig 11.12 class)', () => {
  // A 6 ohm resistor in series with a parallel pair of 12 ohm and 4 ohm, on 9 V.
  // Parallel pair = 3 ohm, total = 9 ohm, so I = 1 A.
  const network = series('root', [resistor('r1', 6), parallel('pair', [resistor('r2', 12), resistor('r3', 4)])]);
  const solution = solveCircuit(network, 9);

  it('reduces the parallel group before adding it in series', () => {
    expect(el(solution, 'pair').resistanceOhms).toBeCloseTo(3);
    expect(solution.totalResistanceOhms).toBeCloseTo(9);
    expect(solution.totalCurrentA).toBeCloseTo(1);
  });

  it('splits the group current in inverse proportion to branch resistance', () => {
    expect(el(solution, 'pair').voltageV).toBeCloseTo(3);
    expect(el(solution, 'r2').currentA).toBeCloseTo(0.25);
    expect(el(solution, 'r3').currentA).toBeCloseTo(0.75);
    expect(el(solution, 'r2').currentA + el(solution, 'r3').currentA).toBeCloseTo(1);
  });
});

describe('solveCircuit — internal resistance', () => {
  it('drops the terminal voltage below the emf under load', () => {
    const solution = solveCircuit(series('s', [resistor('r', 4)]), 6, 2);
    expect(solution.totalCurrentA).toBeCloseTo(1);
    expect(solution.terminalVoltageV).toBeCloseTo(4); // 6 - 1 x 2
  });

  it('leaves terminal voltage at the emf on open circuit', () => {
    const solution = solveCircuit(series('s', [resistor('r', 4), switchComponent('sw', false)]), 6, 2);
    expect(solution.totalCurrentA).toBe(0);
    expect(solution.terminalVoltageV).toBeCloseTo(6);
  });
});

describe('solveCircuit — instruments are ideal', () => {
  it('an ammeter in series does not change the current it measures', () => {
    const withMeter = solveCircuit(series('s', [resistor('r', 10), ammeter('a')]), 5);
    const without = solveCircuit(series('s', [resistor('r', 10)]), 5);
    expect(withMeter.totalCurrentA).toBeCloseTo(without.totalCurrentA);
    expect(el(withMeter, 'a').currentA).toBeCloseTo(0.5);
  });

  it('a voltmeter in parallel draws no current and does not load the circuit', () => {
    const withMeter = solveCircuit(series('s', [parallel('p', [resistor('r', 10), voltmeter('v')])]), 5);
    const without = solveCircuit(series('s', [resistor('r', 10)]), 5);
    expect(withMeter.totalCurrentA).toBeCloseTo(without.totalCurrentA);
    expect(el(withMeter, 'v').currentA).toBe(0);
    expect(el(withMeter, 'p').voltageV).toBeCloseTo(5);
  });
});

describe('solveCircuit — degenerate cases stay finite', () => {
  it('reports a short circuit rather than an infinite reading', () => {
    const solution = solveCircuit(series('s', [switchComponent('sw', true)]), 6);
    expect(solution.shortCircuit).toBe(true);
    expect(solution.elements.size).toBeGreaterThan(0); // still describes the topology
  });

  it('is not a short circuit when internal resistance limits the current', () => {
    const solution = solveCircuit(series('s', [switchComponent('sw', true)]), 6, 0.5);
    expect(solution.shortCircuit).toBe(false);
    expect(solution.totalCurrentA).toBeCloseTo(12);
  });

  it('produces no NaN anywhere, for any combination of open switches', () => {
    for (const closed of [true, false]) {
      for (const emf of [0, 6]) {
        const network = series('s', [resistor('r', 10), switchComponent('sw', closed), parallel('p', [resistor('r2', 5), voltmeter('v')])]);
        const solution = solveCircuit(network, emf);
        expect(Number.isNaN(solution.totalCurrentA)).toBe(false);
        for (const [, value] of solution.elements) {
          expect(Number.isNaN(value.currentA)).toBe(false);
          expect(Number.isNaN(value.voltageV)).toBe(false);
          expect(Number.isNaN(value.powerW)).toBe(false);
        }
      }
    }
  });
});

describe('solveCircuit — power (heating effect, §11.7)', () => {
  it('reports I squared R for each element', () => {
    const solution = solveCircuit(series('s', [bulb('lamp', 20)]), 10);
    const lamp = el(solution, 'lamp');
    expect(lamp.currentA).toBeCloseTo(0.5);
    expect(lamp.powerW).toBeCloseTo(0.5 * 0.5 * 20);
  });

  it('quadruples the power when the current doubles', () => {
    const low = solveCircuit(series('s', [bulb('lamp', 10)]), 5);
    const high = solveCircuit(series('s', [bulb('lamp', 10)]), 10);
    expect(el(high, 'lamp').powerW).toBeCloseTo(el(low, 'lamp').powerW * 4);
  });
});
