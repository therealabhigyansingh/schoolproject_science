import type { SimRegistryEntry } from './types.js';

/**
 * Ch 12 §12.3-12.5 — the motor effect and its converse, all against the
 * electromagnetic machine template. The four entries are the same conductor
 * in the same field, with the causation running one way or the other.
 */
export const MACHINE_ENTRIES: Record<string, SimRegistryEntry> = {
  'P-42': {
    id: 'P-42',
    template: 'em-machine',
    config: {
      id: 'P-42',
      title: 'Force on a Current-Carrying Conductor',
      kind: 'force-on-conductor',
      current: { min: 0, max: 5, default: 2, step: 0.5 },
      fieldStrength: { min: 0, max: 3, default: 1.5, step: 0.1 },
      speed: { min: 0.5, max: 3, default: 1.2, step: 0.1 },
      hint: 'Reverse either the current or the field and the force reverses. Reverse both and it points the same way as before.',
    },
    explanation: {
      concept: 'A conductor carrying a current in a magnetic field experiences a force. The direction of that force is perpendicular to both the current and the field, and is given by Fleming’s left-hand rule.',
      keyPoints: [
        'Fleming’s left-hand rule: stretch the first two fingers and thumb of your left hand at right angles. First finger is the Field, seCond finger is the Current, and the thuMb gives the Motion (the force).',
        'The force is largest when the conductor is at right angles to the field, and zero when it lies along it.',
        'F = BIL: the force grows with the field strength, the current and the length of conductor in the field.',
        'Reversing either the current or the field reverses the force. Reversing both leaves it unchanged.',
        'This is the effect that makes an electric motor turn.',
      ],
      formula: 'F = B I L',
      ncertRef: 'NCERT Ch 12, §12.3, Fig 12.13-12.14',
    },
  },

  'P-43': {
    id: 'P-43',
    template: 'em-machine',
    config: {
      id: 'P-43',
      title: 'DC Electric Motor',
      kind: 'motor',
      current: { min: 0.5, max: 5, default: 2, step: 0.5 },
      fieldStrength: { min: 0.5, max: 3, default: 1.5, step: 0.1 },
      speed: { min: 0.5, max: 5, default: 2, step: 0.25 },
      ring: 'split-ring',
      allowRingChoice: true,
      hint: 'Switch to slip rings and the coil would stop after half a turn — that is why a DC motor needs a split ring.',
    },
    explanation: {
      concept: 'A motor is the force on a current-carrying conductor put to work. The two sides of a coil carry current in opposite directions, so the forces on them are opposite and the coil turns.',
      keyPoints: [
        'The two arms of the coil feel forces in opposite directions, which together produce a turning effect.',
        'After half a turn each arm has swapped sides, so without something to intervene the force would now oppose the rotation.',
        'The split ring commutator reverses the current through the coil every half turn, so the turning effect always acts the same way.',
        'The brushes press against the commutator and carry current in from the supply.',
        'More current, a stronger field or more turns all increase the turning effect.',
      ],
      ncertRef: 'NCERT Ch 12, §12.4, Fig 12.15',
    },
  },

  'P-44': {
    id: 'P-44',
    template: 'em-machine',
    config: {
      id: 'P-44',
      title: 'Electromagnetic Induction',
      kind: 'induction',
      fieldStrength: { min: 0.5, max: 3, default: 1.5, step: 0.1 },
      speed: { min: 0.5, max: 4, default: 1.5, step: 0.25 },
      turns: { min: 1, max: 8, default: 3, step: 1 },
      hint: 'Watch the galvanometer: it kicks one way as the magnet goes in and the other way as it comes out. When the magnet is momentarily still, nothing happens.',
    },
    explanation: {
      concept: 'Moving a magnet near a coil induces a current in it. What matters is the *change* in the magnetic field linked with the coil — not the field itself.',
      keyPoints: [
        'The galvanometer deflects only while the magnet is moving. Hold it still inside the coil and the current stops.',
        'Pushing the magnet in and pulling it out deflect the needle in opposite directions, because the flux is increasing in one case and decreasing in the other.',
        'Moving the magnet faster induces a larger current, as does using a stronger magnet or more turns.',
        'It makes no difference whether the magnet or the coil moves — only the relative motion matters.',
        'This is the principle behind every generator, and behind the transformer.',
      ],
      ncertRef: 'NCERT Ch 12, §12.5, Activity 12.3-12.5',
    },
  },

  'P-45': {
    id: 'P-45',
    template: 'em-machine',
    config: {
      id: 'P-45',
      title: 'AC and DC Generators',
      kind: 'generator',
      fieldStrength: { min: 0.5, max: 3, default: 1.5, step: 0.1 },
      speed: { min: 0.5, max: 4, default: 2, step: 0.25 },
      turns: { min: 1, max: 8, default: 2, step: 1 },
      ring: 'slip-ring',
      allowRingChoice: true,
      hint: 'Switch between slip rings and a split ring and watch the trace: the same coil gives alternating current or direct current depending only on how it is connected.',
    },
    explanation: {
      concept: 'A generator is a motor run backwards: turning a coil in a magnetic field induces a current instead of consuming one. Whether that current alternates depends entirely on how the coil is connected to the outside circuit.',
      keyPoints: [
        'As the coil turns, the flux through it changes continuously, so an emf is induced continuously.',
        'The emf is largest when the coil is moving across the field lines, and zero twice per turn when it is moving along them.',
        'With slip rings the connection never changes, so the output reverses every half turn — alternating current.',
        'With a split ring the connection reverses every half turn too, and the two reversals cancel — the output stays one-directional, giving direct current.',
        'In India, mains AC changes direction 100 times a second, which is a frequency of 50 Hz.',
      ],
      ncertRef: 'NCERT Ch 12, §12.5, Fig 12.17',
    },
  },
};
