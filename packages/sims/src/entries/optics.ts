import type { SimRegistryEntry } from './types.js';

/**
 * Ch 9 — Light: Reflection and Refraction. Every entry is a
 * `RayOpticsBenchConfig` against the shared ray-optics bench template; the
 * mirror and lens cases differ only by config.
 */
export const OPTICS_ENTRIES: Record<string, SimRegistryEntry> = {
  'P-01': {
    id: 'P-01',
    template: 'ray-optics-bench',
    config: {
      id: 'P-01',
      title: 'Laws of Reflection — Plane Mirror',
      elementKind: 'plane-mirror',
      objectDistance: { min: 5, max: 60, default: 20 },
      objectHeight: { min: 2, max: 10, default: 5 },
    },
    explanation: {
      concept: 'A plane mirror always forms a virtual, erect image the same size as the object, as far behind the mirror as the object is in front of it.',
      keyPoints: [
        'The angle of incidence always equals the angle of reflection.',
        'The image is virtual — it cannot be caught on a screen — because the reflected rays only appear to meet behind the mirror.',
        'Image distance always equals object distance; magnification is always exactly 1.',
        'Move the object closer or farther and watch the image follow symmetrically.',
      ],
      ncertRef: 'NCERT Ch 9, §9.1, Fig 9.1',
    },
  },

  'P-02': {
    id: 'P-02',
    template: 'ray-optics-bench',
    config: {
      id: 'P-02',
      title: 'Concave & Convex Mirror Ray Diagram',
      elementKind: 'curved-mirror',
      curveType: 'concave',
      allowElementTypeToggle: true,
      focalLength: { min: 5, max: 30, default: 15 },
      objectDistance: { min: 5, max: 90, default: 45 },
      objectHeight: { min: 2, max: 10, default: 5 },
    },
    explanation: {
      concept: 'A concave mirror’s image changes character — real/virtual, erect/inverted, magnified/diminished — depending purely on where the object sits relative to the focus (F) and centre of curvature (C).',
      keyPoints: [
        'Object beyond C: real, inverted, diminished image between F and C.',
        'Object at C: real, inverted, same-size image at C.',
        'Object between C and F: real, inverted, magnified image beyond C.',
        'Object inside F: virtual, erect, magnified image behind the mirror.',
        'Switch to Convex to see why a convex mirror always gives a virtual, erect, diminished image — useful for a wide field of view.',
      ],
      formula: '1/v + 1/u = 1/f      m = −v/u',
      ncertRef: 'NCERT Ch 9, §9.2, Fig 9.7, Activity 9.5',
    },
  },

  'P-03': {
    id: 'P-03',
    template: 'ray-optics-bench',
    config: {
      id: 'P-03',
      title: 'Convex Mirror Ray Diagram',
      elementKind: 'curved-mirror',
      curveType: 'convex',
      allowElementTypeToggle: true,
      focalLength: { min: 5, max: 30, default: 15 },
      objectDistance: { min: 5, max: 90, default: 30 },
      objectHeight: { min: 2, max: 10, default: 5 },
    },
    explanation: {
      concept: 'A convex mirror always forms a virtual, erect, diminished image, no matter how close or far the object is — which is exactly why it is used for a wide field of view in vehicle mirrors.',
      keyPoints: [
        'The image is always between the pole and the focus, behind the mirror.',
        'The image gets smaller (more diminished) as the object moves farther away.',
        'Try switching to Concave to compare — a concave mirror\'s image type depends on object position; a convex mirror\'s never does.',
      ],
      formula: '1/v + 1/u = 1/f      m = −v/u',
      ncertRef: 'NCERT Ch 9, §9.2.1',
    },
  },

  'P-10': {
    id: 'P-10',
    template: 'ray-optics-bench',
    config: {
      id: 'P-10',
      title: 'Convex Lens Ray Diagram',
      elementKind: 'lens',
      curveType: 'convex',
      allowElementTypeToggle: true,
      focalLength: { min: 5, max: 30, default: 15 },
      objectDistance: { min: 5, max: 90, default: 30 },
      objectHeight: { min: 2, max: 10, default: 4 },
    },
    explanation: {
      concept: 'A convex (converging) lens forms the same sequence of image types as a concave mirror, but the image forms on the far side of the lens from the object, not the same side.',
      keyPoints: [
        'Object beyond 2F1: real, inverted, diminished image between F2 and 2F2.',
        'Object at 2F1: real, inverted, same-size image at 2F2.',
        'Object between F1 and the lens: virtual, erect, magnified image on the same side as the object — this is how a magnifying glass works.',
        'Compare the ray construction here with the mirror sim: parallel-ray and centre-ray rules look similar, but light now passes through the lens rather than bouncing back.',
      ],
      formula: '1/v − 1/u = 1/f      m = v/u',
      ncertRef: 'NCERT Ch 9, §9.3.4, Fig 9.16',
    },
  },

  'P-11': {
    id: 'P-11',
    template: 'ray-optics-bench',
    config: {
      id: 'P-11',
      title: 'Concave Lens Ray Diagram',
      elementKind: 'lens',
      curveType: 'concave',
      allowElementTypeToggle: true,
      focalLength: { min: 5, max: 30, default: 15 },
      objectDistance: { min: 5, max: 90, default: 30 },
      objectHeight: { min: 2, max: 10, default: 4 },
    },
    explanation: {
      concept: 'A concave (diverging) lens always forms a virtual, erect, diminished image on the same side as the object, no matter the object distance.',
      keyPoints: [
        'The image is always between the lens and its focus F1, on the object\'s side.',
        'This is used to correct short-sightedness (myopia) — see the Human Eye chapter.',
        'Compare with the convex lens: convex can produce either a real or virtual image; concave (diverging) never produces a real image.',
      ],
      formula: '1/v − 1/u = 1/f      m = v/u',
      ncertRef: 'NCERT Ch 9, Fig 9.17',
    },
  },
};
