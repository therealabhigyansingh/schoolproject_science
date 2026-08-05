import type { SimRegistryEntry } from './types.js';

/**
 * Ch 12 — Magnetic Effects of Electric Current. Every entry is a source name
 * plus a `FieldViewerConfig`; the field lines, the compass and the artwork all
 * come from the shared template. Oersted, the thumb rule, the loop and the
 * solenoid differ only by which source the config names.
 */
export const MAGNETISM_ENTRIES: Record<string, SimRegistryEntry> = {
  'P-37': {
    id: 'P-37',
    template: 'field-viewer',
    config: {
      id: 'P-37',
      title: 'Oersted’s Experiment — a Compass near a Wire',
      source: 'straight-wire',
      current: { min: 0, max: 5, default: 2, step: 0.5 },
      compassStart: { x: 220, y: 80 },
      hint: 'Turn the current down to zero and the needle has nothing to align with. Turn it up and the needle swings. Reverse the current and it swings the other way.',
    },
    explanation: {
      concept: 'A compass needle placed near a current-carrying wire is deflected. This was the first evidence that an electric current produces a magnetic field — electricity and magnetism are not separate phenomena.',
      keyPoints: [
        'With no current there is no deflection: the field is produced by the current, not by the wire itself.',
        'Reversing the current direction reverses the deflection, so the field has a direction tied to the current’s.',
        'Increasing the current strengthens the field and the needle aligns more firmly.',
        'Moving the compass further from the wire weakens the field — watch the field-strength readout fall.',
      ],
      ncertRef: 'NCERT Ch 12, Activity 12.1',
    },
  },

  'P-38': {
    id: 'P-38',
    template: 'field-viewer',
    config: {
      id: 'P-38',
      title: 'Bar Magnet Field Lines',
      source: 'bar-magnet',
      compassStart: { x: 220, y: 70 },
      hint: 'Drag the compass around the magnet and watch the needle stay tangent to the field line it sits on — that is what a field line means.',
    },
    explanation: {
      concept: 'A magnetic field line shows the direction a compass needle would point at each place. Outside the magnet the lines run from the north pole to the south pole; inside, they run south to north, so every line is a closed loop.',
      keyPoints: [
        'The needle at any point is a tangent to the field line through that point.',
        'Lines are crowded where the field is strong — near the poles — and spread out where it is weak.',
        'No two field lines ever cross: if they did, a compass at the crossing would have to point two ways at once.',
        'Flip the poles and every line reverses direction while keeping exactly the same shape.',
      ],
      ncertRef: 'NCERT Ch 12, §12.1, Fig 12.4',
    },
  },

  'P-39': {
    id: 'P-39',
    template: 'field-viewer',
    config: {
      id: 'P-39',
      title: 'Field of a Straight Conductor — Right-Hand Thumb Rule',
      source: 'straight-wire',
      current: { min: 0.5, max: 5, default: 2, step: 0.5 },
      compassStart: { x: 290, y: 150 },
      hint: 'Point your right thumb along the current (out of the page, towards you) and your curled fingers give the direction of the field — anticlockwise, exactly as drawn.',
    },
    explanation: {
      concept: 'The magnetic field around a long straight conductor consists of concentric circles centred on the wire. The right-hand thumb rule gives their direction.',
      keyPoints: [
        'Hold the wire in your right hand with the thumb pointing along the current; your fingers curl the way the field does.',
        'With the current coming out of the page towards you, the field circles anticlockwise.',
        'The field is strongest close to the wire and falls off as 1/r — the circles are drawn further apart further out.',
        'Doubling the current doubles the field strength everywhere without changing the shape of the lines.',
      ],
      formula: 'B ∝ I / r',
      ncertRef: 'NCERT Ch 12, §12.2.1, Fig 12.7',
    },
  },

  'P-40': {
    id: 'P-40',
    template: 'field-viewer',
    config: {
      id: 'P-40',
      title: 'Field of a Circular Loop',
      source: 'loop',
      current: { min: 0.5, max: 5, default: 2, step: 0.5 },
      compassStart: { x: 220, y: 150 },
      hint: 'Notice the field lines are nearly straight at the centre of the loop but curve tightly near the wire — the loop concentrates the field along its axis.',
    },
    explanation: {
      concept: 'Every part of a circular current-carrying loop contributes a field in the same direction at the centre, so their effects add up and the field along the axis is much stronger than around a straight wire carrying the same current.',
      keyPoints: [
        'Close to the wire the field lines are almost circles, as they are for a straight conductor.',
        'At the centre of the loop the field is a straight line along the axis, perpendicular to the plane of the loop.',
        'The field at the centre is proportional to the current and inversely proportional to the loop’s radius.',
        'With n turns instead of one, the field at the centre is n times stronger — which is the idea a solenoid takes further.',
      ],
      formula: 'B ∝ n I / r',
      ncertRef: 'NCERT Ch 12, §12.2.3, Fig 12.9',
    },
  },

  'P-41': {
    id: 'P-41',
    template: 'field-viewer',
    config: {
      id: 'P-41',
      title: 'Solenoid Field and the Electromagnet',
      source: 'solenoid',
      current: { min: 0.5, max: 5, default: 2, step: 0.5 },
      turns: { min: 2, max: 14, default: 7, step: 1 },
      compassStart: { x: 220, y: 70 },
      hint: 'Add turns and watch the field inside grow and straighten out. Outside, the pattern is the same shape as a bar magnet’s — one end acts as north, the other as south.',
    },
    explanation: {
      concept: 'A solenoid is a coil of many circular turns. Inside it the fields of all the turns add to give a strong, nearly uniform field, and outside it the pattern is indistinguishable from a bar magnet’s.',
      keyPoints: [
        'The field inside is uniform: parallel, equally spaced lines of the same strength throughout.',
        'One end behaves as a north pole and the other as a south pole, so a solenoid can be used exactly like a bar magnet.',
        'Adding turns or increasing the current strengthens the field — that is the control a permanent magnet does not give you.',
        'Putting a soft iron core inside makes an electromagnet, which can be switched off entirely by cutting the current.',
      ],
      ncertRef: 'NCERT Ch 12, §12.2.4, Fig 12.10-12.11',
    },
  },
};
