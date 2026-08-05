import { ammeter, bulb, parallel, resistor, series, switchComponent, voltmeter } from '@sci/engine-physics';
import type { SimRegistryEntry } from './types.js';

/**
 * Ch 11 — Electricity. Every entry here is a `Network` (topology, as data)
 * plus a `CircuitBoardConfig`; none of them contain rendering, solving or
 * control code. The differences a class is being taught between these
 * simulations — series vs parallel vs mixed — are literally the differences
 * between the `network` values below.
 */
export const ELECTRICITY_ENTRIES: Record<string, SimRegistryEntry> = {
  'P-27': {
    id: 'P-27',
    template: 'circuit-board',
    config: {
      id: 'P-27',
      title: 'Circuit Bench — Ammeter, Voltmeter and Switch',
      network: series('root', [
        ammeter('meter-a'),
        resistor('r1', 10, 'R1'),
        switchComponent('sw', true),
        parallel('probe', [resistor('r2', 20, 'R2'), voltmeter('meter-v')]),
      ]),
      emf: { min: 1, max: 12, default: 6 },
      adjustable: [
        { componentId: 'r1', label: 'R1', min: 1, max: 40, default: 10 },
        { componentId: 'r2', label: 'R2', min: 1, max: 40, default: 20 },
      ],
      toggles: [{ componentId: 'sw', label: 'Switch closed', default: true }],
      readouts: [
        { nodeId: 'meter-a', label: 'Ammeter reads', quantity: 'current' },
        { nodeId: 'probe', label: 'Voltmeter reads', quantity: 'voltage' },
      ],
      hint: 'The blue dots are electrons — the particles that actually move in a metal. The red arrowheads are conventional current, which by definition points the other way.',
    },
    explanation: {
      concept: 'An ammeter is always connected in series so the whole current passes through it, and a voltmeter is always connected in parallel across the component whose potential difference you want to measure.',
      keyPoints: [
        'An ideal ammeter has zero resistance, so inserting it does not change the current it is measuring.',
        'An ideal voltmeter has infinite resistance, so it draws no current and does not load the circuit.',
        'That is why the two meters are connected differently — swapping them would short the circuit or read nothing.',
        'Watch the two streams move in opposite directions. Electric current was defined as the flow of positive charge long before anyone knew that electrons carry it in a metal, so the electrons drift from the negative terminal round to the positive one — opposite to the conventional current arrow. Both descriptions are correct; only the sign convention differs.',
        'Open the switch and both readings fall to zero: no complete path means no current.',
      ],
      formula: 'V = I R',
      ncertRef: 'NCERT Ch 11, §11.3, Fig 11.1-11.3',
    },
  },

  'P-28': {
    id: 'P-28',
    template: 'circuit-board',
    config: {
      id: 'P-28',
      title: 'Ohm’s Law — Current versus Voltage',
      network: series('root', [ammeter('meter-a'), resistor('r', 6, 'R')]),
      emf: { min: 0, max: 12, default: 6, step: 0.5 },
      adjustable: [{ componentId: 'r', label: 'Resistance', min: 1, max: 30, default: 6 }],
      readouts: [{ nodeId: 'r', label: 'Voltage across R', quantity: 'voltage' }],
      hint: 'Sweep the cell voltage and watch the current rise in exact proportion — that straight-line relationship is Ohm’s law. Then change R and see the proportion change.',
    },
    explanation: {
      concept: 'For a metallic conductor at constant temperature, the current through it is directly proportional to the potential difference across it. The constant of proportionality is its resistance.',
      keyPoints: [
        'Double the voltage and the current doubles; halve it and the current halves.',
        'Increasing the resistance at a fixed voltage reduces the current in inverse proportion.',
        'A V-I graph for an ohmic conductor is a straight line through the origin; its slope is 1/R.',
        'Ohm’s law holds only while the physical conditions — temperature especially — stay constant.',
      ],
      formula: 'V = I R',
      ncertRef: 'NCERT Ch 11, §11.4, Activity 11.6',
    },
  },

  'P-31': {
    id: 'P-31',
    template: 'circuit-board',
    config: {
      id: 'P-31',
      title: 'Resistors in Series',
      network: series('root', [resistor('r1', 5, 'R1'), resistor('r2', 8, 'R2'), resistor('r3', 12, 'R3')]),
      emf: { min: 1, max: 12, default: 6 },
      adjustable: [
        { componentId: 'r1', label: 'R1', min: 1, max: 30, default: 5 },
        { componentId: 'r2', label: 'R2', min: 1, max: 30, default: 8 },
        { componentId: 'r3', label: 'R3', min: 1, max: 30, default: 12 },
      ],
      readouts: [
        { nodeId: 'r1', label: 'V across R1', quantity: 'voltage' },
        { nodeId: 'r2', label: 'V across R2', quantity: 'voltage' },
        { nodeId: 'r3', label: 'V across R3', quantity: 'voltage' },
      ],
      hint: 'Every charge dot moves at the same speed all the way round — that is the current being the same through all three resistors.',
    },
    explanation: {
      concept: 'When resistors are joined end to end, the same current flows through each of them, and the supply voltage divides between them in proportion to their resistances.',
      keyPoints: [
        'The equivalent resistance is the simple sum: R = R1 + R2 + R3.',
        'Series resistance is always larger than the largest individual resistor.',
        'The current is the same at every point — check the charge dots all move together.',
        'The three voltage readouts always add up to the supply voltage; the biggest resistor takes the biggest share.',
      ],
      formula: 'R = R₁ + R₂ + R₃      V = V₁ + V₂ + V₃',
      ncertRef: 'NCERT Ch 11, §11.6.1',
    },
  },

  'P-32': {
    id: 'P-32',
    template: 'circuit-board',
    config: {
      id: 'P-32',
      title: 'Resistors in Parallel',
      network: parallel('root', [resistor('r1', 5, 'R1'), resistor('r2', 10, 'R2'), resistor('r3', 30, 'R3')]),
      emf: { min: 1, max: 12, default: 12 },
      adjustable: [
        { componentId: 'r1', label: 'R1', min: 1, max: 40, default: 5 },
        { componentId: 'r2', label: 'R2', min: 1, max: 40, default: 10 },
        { componentId: 'r3', label: 'R3', min: 1, max: 40, default: 30 },
      ],
      readouts: [
        { nodeId: 'r1', label: 'I through R1', quantity: 'current' },
        { nodeId: 'r2', label: 'I through R2', quantity: 'current' },
        { nodeId: 'r3', label: 'I through R3', quantity: 'current' },
      ],
      hint: 'Watch the charge dots: the smallest resistor’s branch visibly runs fastest, because it carries the most current for the same voltage.',
    },
    explanation: {
      concept: 'When resistors are connected side by side across the same two points, each one has the full supply voltage across it, and the total current divides between them in inverse proportion to their resistances.',
      keyPoints: [
        'Reciprocals add: 1/R = 1/R₁ + 1/R₂ + 1/R₃.',
        'Parallel resistance is always smaller than the smallest individual resistor — adding a branch gives current another path, so total resistance falls.',
        'Every branch has the same voltage across it; the branch currents add up to the total.',
        'This is why household appliances are wired in parallel: each gets the full mains voltage and can be switched independently.',
      ],
      formula: '1/R = 1/R₁ + 1/R₂ + 1/R₃      I = I₁ + I₂ + I₃',
      ncertRef: 'NCERT Ch 11, §11.6.2',
    },
  },

  'P-33': {
    id: 'P-33',
    template: 'circuit-board',
    config: {
      id: 'P-33',
      title: 'Mixed Series-Parallel Network',
      network: series('root', [resistor('r1', 6, 'R1'), parallel('pair', [resistor('r2', 12, 'R2'), resistor('r3', 4, 'R3')])]),
      emf: { min: 1, max: 12, default: 9 },
      adjustable: [
        { componentId: 'r1', label: 'R1 (series)', min: 1, max: 30, default: 6 },
        { componentId: 'r2', label: 'R2 (parallel)', min: 1, max: 30, default: 12 },
        { componentId: 'r3', label: 'R3 (parallel)', min: 1, max: 30, default: 4 },
      ],
      readouts: [
        { nodeId: 'pair', label: 'Parallel pair', quantity: 'resistance' },
        { nodeId: 'r2', label: 'I through R2', quantity: 'current' },
        { nodeId: 'r3', label: 'I through R3', quantity: 'current' },
      ],
      hint: 'Solve it the way the textbook does: reduce the parallel pair to a single resistance first, then add it to R1 in series.',
    },
    explanation: {
      concept: 'A mixed network is solved by reduction: collapse each parallel group into a single equivalent resistance, then add the remaining resistances in series.',
      keyPoints: [
        'With R2 = 12 Ω and R3 = 4 Ω in parallel, the pair reduces to 3 Ω.',
        'That 3 Ω is then in series with R1 = 6 Ω, giving 9 Ω in total.',
        'The full current flows through R1, then splits between R2 and R3 in inverse proportion to their resistances.',
        'Change any resistor and watch the parallel-pair readout update before the total does — that is the reduction step made visible.',
      ],
      formula: 'R = R₁ + (R₂R₃)/(R₂+R₃)',
      ncertRef: 'NCERT Ch 11, Fig 11.12',
    },
  },

  'P-34': {
    id: 'P-34',
    template: 'circuit-board',
    config: {
      id: 'P-34',
      title: 'Heating Effect of Current — H = I²Rt',
      network: series('root', [ammeter('meter-a'), bulb('lamp', 12, 'Filament')]),
      emf: { min: 0, max: 12, default: 6 },
      adjustable: [{ componentId: 'lamp', label: 'Filament resistance', min: 2, max: 40, default: 12 }],
      readouts: [
        { nodeId: 'lamp', label: 'Power dissipated', quantity: 'power' },
        { nodeId: 'lamp', label: 'Voltage across filament', quantity: 'voltage' },
      ],
      hint: 'Power depends on the square of the current — doubling the voltage makes the filament four times as bright, not twice.',
    },
    explanation: {
      concept: 'Current flowing through a resistance does work against it, and that energy appears as heat. The rate of heating is proportional to the square of the current.',
      keyPoints: [
        'H = I²Rt: heat produced rises with the square of the current, so small current changes matter a lot.',
        'The heat comes from the drifting electrons colliding with the atoms of the filament — more current means more collisions per second, and the metal warms up.',
        'Double the supply voltage and the current doubles, so the power becomes four times greater — watch the filament glow jump.',
        'This is the useful effect in a heater, an electric iron and a filament lamp, and the wasteful effect in a transmission line.',
        'The filament of a bulb is made of tungsten precisely because it can reach a high enough temperature to glow without melting.',
      ],
      formula: 'H = I²Rt      P = VI = I²R',
      ncertRef: 'NCERT Ch 11, §11.7',
    },
  },

  'P-35': {
    id: 'P-35',
    template: 'circuit-board',
    config: {
      id: 'P-35',
      title: 'Short Circuit and the Need for a Fuse',
      // The switch sits in parallel with the lamp: closing it offers current a
      // zero-resistance path around the lamp, which is exactly what a short is.
      network: series('root', [ammeter('meter-a'), parallel('branch', [bulb('lamp', 12, 'Lamp'), switchComponent('short', false, 'Short')])]),
      emf: { min: 1, max: 12, default: 6 },
      // Without an internal resistance a short would be a division by zero.
      // A real cell has one, and it is the only thing limiting the current here.
      internalResistanceOhms: 0.5,
      adjustable: [{ componentId: 'lamp', label: 'Lamp resistance', min: 4, max: 40, default: 12 }],
      toggles: [{ componentId: 'short', label: 'Short across the lamp', default: false }],
      readouts: [
        { nodeId: 'lamp', label: 'Lamp power', quantity: 'power' },
        { nodeId: 'branch', label: 'Voltage across lamp', quantity: 'voltage' },
      ],
      hint: 'Close the short and watch the current jump while the lamp goes dark — all the current is now bypassing it through a path with almost no resistance.',
    },
    explanation: {
      concept: 'A short circuit is an unintended low-resistance path across part of a circuit. Because resistance is what limits current, removing it makes the current rise sharply — enough to overheat the wiring.',
      keyPoints: [
        'Closing the short gives current a path with essentially no resistance, so almost none of it goes through the lamp — the lamp goes out.',
        'The current is now limited only by the cell’s own internal resistance, so it rises dramatically.',
        'Since heating goes as I²R, that large current is what makes wires overheat and start fires.',
        'A fuse is a deliberately weak link: a thin wire that melts and breaks the circuit once the current exceeds a safe value.',
      ],
      formula: 'I = ε / (R + r)',
      ncertRef: 'NCERT Ch 11, §11.7.1',
    },
  },
};
