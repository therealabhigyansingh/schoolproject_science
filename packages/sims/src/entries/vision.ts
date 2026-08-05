import type { SimRegistryEntry } from './types.js';

/**
 * Ch 10 §10.1-10.2 — the human eye and its defects, all against the eye bench.
 * Each entry is the same optical system with a different eyeball length,
 * accommodation range, and spectacle lens.
 */
export const VISION_ENTRIES: Record<string, SimRegistryEntry> = {
  'P-14': {
    id: 'P-14',
    template: 'eye-bench',
    config: {
      id: 'P-14',
      title: 'The Human Eye',
      condition: 'normal',
      objectDistance: { min: 25, max: 600, default: 300 },
      hint: 'Light is bent most at the cornea, then fine-tuned by the lens, and forms an image on the retina.',
    },
    explanation: {
      concept: 'The eye is a lens system that forms a real, inverted image on the retina. The cornea does most of the bending; the lens makes the fine adjustment that keeps the image sharp as objects move.',
      keyPoints: [
        'The cornea is the transparent bulge at the front, where most of the refraction happens.',
        'The iris controls the size of the pupil, and so how much light gets in.',
        'The crystalline lens fine-tunes the focus; the ciliary muscles change its curvature.',
        'The retina is the light-sensitive screen at the back, and the optic nerve carries the signal to the brain.',
        'The image on the retina is real and inverted — the brain does the rest.',
      ],
      ncertRef: 'NCERT Ch 10, §10.1, Fig 10.1',
    },
  },

  'P-15': {
    id: 'P-15',
    template: 'eye-bench',
    config: {
      id: 'P-15',
      title: 'Power of Accommodation',
      condition: 'normal',
      objectDistance: { min: 25, max: 600, default: 300 },
      allowAccommodation: true,
      hint: 'Bring the object closer and the eye adds power to keep the image on the retina. Closer than about 25 cm it runs out of range and the image blurs.',
    },
    explanation: {
      concept: 'The eye changes the focal length of its own lens to keep the image on the retina as objects move nearer or further. This ability is called the power of accommodation.',
      keyPoints: [
        'Ciliary muscles squeeze the lens to make it more curved, which shortens its focal length and raises its power.',
        'Relaxed muscles give the thinnest lens and the longest focal length, which focuses distant objects.',
        'The nearest point that can be seen clearly is the near point, about 25 cm for a young adult.',
        'The furthest is the far point — infinity for a normal eye.',
        'The eye cannot increase its power without limit, so below the near point the image falls behind the retina and blurs.',
      ],
      ncertRef: 'NCERT Ch 10, §10.1.1',
    },
  },

  'P-16': {
    id: 'P-16',
    template: 'eye-bench',
    config: {
      id: 'P-16',
      title: 'Myopia and its Correction',
      condition: 'myopia',
      objectDistance: { min: 25, max: 600, default: 500 },
      correctionPower: { min: -5, max: 0, default: 0, step: 0.25 },
      hint: 'With no correction, distant objects focus in front of the retina. Add concave (negative) power until the marker turns green.',
    },
    explanation: {
      concept: 'In short-sightedness the eyeball is too long for its lens, so light from distant objects converges before it reaches the retina. Near objects are still seen clearly; distant ones are not.',
      keyPoints: [
        'The far point of a myopic eye is closer than infinity — beyond it, everything is blurred.',
        'The image of a distant object forms in front of the retina, not on it.',
        'A concave (diverging) lens spreads the light slightly before it enters the eye, pushing the image back onto the retina.',
        'The correcting lens has negative power, so a prescription for myopia is always a minus number.',
        'Causes are an elongated eyeball or a lens that is too strongly curved.',
      ],
      formula: 'P = 1/f (metres), negative for a diverging lens',
      ncertRef: 'NCERT Ch 10, §10.2.1, Fig 10.2',
    },
  },

  'P-17': {
    id: 'P-17',
    template: 'eye-bench',
    config: {
      id: 'P-17',
      title: 'Hypermetropia and its Correction',
      condition: 'hypermetropia',
      objectDistance: { min: 15, max: 600, default: 25 },
      correctionPower: { min: 0, max: 5, default: 0, step: 0.25 },
      hint: 'With no correction, a nearby object focuses behind the retina. Add convex (positive) power until the marker turns green.',
    },
    explanation: {
      concept: 'In long-sightedness the eyeball is too short for its lens, so light from nearby objects would converge behind the retina. Distant objects are seen clearly; near ones are not.',
      keyPoints: [
        'The near point of a hypermetropic eye is further away than the usual 25 cm.',
        'The image of a nearby object would form behind the retina.',
        'A convex (converging) lens adds power, bringing the image forward onto the retina.',
        'The correcting lens has positive power, so a prescription for hypermetropia is a plus number.',
        'Causes are a shortened eyeball or a lens that is too flat.',
      ],
      formula: 'P = 1/f (metres), positive for a converging lens',
      ncertRef: 'NCERT Ch 10, §10.2.2, Fig 10.3',
    },
  },

  'P-18': {
    id: 'P-18',
    template: 'eye-bench',
    config: {
      id: 'P-18',
      title: 'Presbyopia and the Bifocal Lens',
      condition: 'presbyopia',
      objectDistance: { min: 20, max: 600, default: 30 },
      correctionPower: { min: 0, max: 4, default: 0, step: 0.25 },
      hint: 'The eyeball is a normal length, but the lens can barely change shape any more — so near objects blur even though distant ones are fine.',
    },
    explanation: {
      concept: 'With age the ciliary muscles weaken and the lens stiffens, so the eye loses most of its power of accommodation. Distant vision may be perfect while near vision fails.',
      keyPoints: [
        'This is not an eyeball of the wrong length — it is a loss of the *range* of the lens.',
        'The near point gradually recedes, so reading becomes difficult while distance vision stays sharp.',
        'Move the object far away and it is seen clearly with no correction at all; bring it close and it blurs.',
        'A converging lens restores near vision, but would spoil distance vision if worn all the time.',
        'A bifocal lens solves this: the upper half is concave or plain for distance, the lower half convex for reading.',
      ],
      ncertRef: 'NCERT Ch 10, §10.2.3',
    },
  },
};
