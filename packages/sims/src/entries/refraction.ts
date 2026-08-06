import type { SimRegistryEntry } from './types.js';

/**
 * Ch 9 §9.3 and Ch 10 §10.3-10.4 — refraction. Every entry names a `scene` on
 * the shared refraction bench; the ray tracing, artwork and readouts are the
 * template's. Snell's law, the glass slab, the prism, dispersion and
 * recombination differ only in which body the ray is pushed through.
 */
export const REFRACTION_ENTRIES: Record<string, SimRegistryEntry> = {
  'P-07': {
    id: 'P-07',
    template: 'refraction-bench',
    config: {
      id: 'P-07',
      title: 'Refraction Through a Glass Slab',
      scene: 'slab',
      incidence: { min: 0, max: 70, default: 40 },
      refractiveIndex: { min: 1.3, max: 2.0, default: 1.52 },
      hint: 'The emergent ray is parallel to the incident ray — the slab does not bend light overall, it only shifts it sideways.',
    },
    explanation: {
      concept: 'A ray entering a rectangular glass slab bends towards the normal, and bends away again by the same amount on the way out. The two bends cancel, so the emergent ray is parallel to the incident ray but displaced sideways.',
      keyPoints: [
        'The two refracting surfaces are parallel, which is why the second refraction exactly undoes the first.',
        'The angle of emergence equals the angle of incidence — compare the two readouts as you move the slider.',
        'Inside the glass the ray is bent towards the normal, so the angle of refraction is always the smaller of the three.',
        'The sideways displacement is called the lateral displacement. It is the perpendicular gap between the emergent ray and the dashed line, which is where the light would have gone with no glass in the way.',
        'A greater angle of incidence gives a greater displacement; a denser or thicker slab does too.',
        'A ray hitting the slab along the normal passes straight through with no bending and no displacement at all.',
      ],
      formula: 'n₁ sin i = n₂ sin r',
      ncertRef: 'NCERT Ch 9, §9.3.1, Activity 9.11-9.12',
    },
  },

  'P-08': {
    id: 'P-08',
    template: 'refraction-bench',
    config: {
      id: 'P-08',
      title: 'Snell’s Law, Critical Angle and Total Internal Reflection',
      scene: 'interface',
      incidence: { min: 0, max: 85, default: 35 },
      refractiveIndex: { min: 1.1, max: 2.5, default: 1.52 },
      allowRayFromDenser: true,
      hint: 'Send the ray from inside the glass and increase the angle: past the critical angle no light escapes at all.',
    },
    explanation: {
      concept: 'When light crosses a boundary between two media its direction changes, by an amount set by Snell’s law. Going from a denser medium into a rarer one there is an angle beyond which it cannot get out at all.',
      keyPoints: [
        'n₁ sin i = n₂ sin r: entering a denser medium light bends towards the normal, entering a rarer one it bends away.',
        'A ray along the normal is not bent at all, whatever the two media are.',
        'Going from denser to rarer, the angle of refraction reaches 90° at the critical angle — the refracted ray skims along the surface.',
        'Beyond the critical angle there is no refracted ray: all the light is reflected back inside. That is total internal reflection.',
        'A denser medium has a smaller critical angle. Diamond’s is only about 24°, which is why a cut diamond sparkles so much.',
      ],
      formula: 'n₁ sin i = n₂ sin r      sin C = n₂/n₁',
      ncertRef: 'NCERT Ch 9, §9.3.2-9.3.3',
    },
  },

  'P-09': {
    id: 'P-09',
    template: 'refraction-bench',
    config: {
      id: 'P-09',
      title: 'Apparent Depth — the Coin in the Beaker',
      scene: 'apparent-depth',
      incidence: { min: 5, max: 60, default: 30 },
      refractiveIndex: { min: 1.1, max: 2.0, default: 1.33 },
      depth: { min: 20, max: 120, default: 70 },
      hint: 'The dashed coin is where your eye thinks the coin is. Increase the refractive index and the illusion gets stronger.',
    },
    explanation: {
      concept: 'Light from an object under water bends away from the normal as it leaves the surface. Your eye traces those rays back in straight lines, so the object appears shallower than it really is.',
      keyPoints: [
        'Real depth ÷ apparent depth = the refractive index of the liquid.',
        'Water’s refractive index is 1.33, so a coin looks about three quarters of its true depth below the surface.',
        'The same effect makes a pencil standing in a glass of water look bent at the surface.',
        'A denser liquid raises the apparent position further — compare water with a heavier liquid using the slider.',
      ],
      formula: 'n = real depth / apparent depth',
      ncertRef: 'NCERT Ch 9, §9.3.1, Activity 9.9-9.10',
    },
  },

  'P-22': {
    id: 'P-22',
    template: 'refraction-bench',
    config: {
      id: 'P-22',
      title: 'Rainbow Formation in a Raindrop',
      scene: 'raindrop',
      // 0.86 is the stationary point: the angle the ray returns at is at its
      // greatest here and barely changes, which is what makes the bow.
      impactParameter: { min: 0.15, max: 0.97, default: 0.86, step: 0.01 },
      hint: 'Move the ray up and down the drop and watch the angle it comes back at. Around 0.86 it stops changing — light striking anywhere near there returns at the same angle, piles up, and that is the rainbow.',
    },
    explanation: {
      concept: 'A rainbow is sunlight refracted, dispersed, internally reflected and refracted again by millions of raindrops. Each drop sends every colour back at its own angle, and you see whichever colour happens to be aimed at your eye.',
      keyPoints: [
        'Light refracts and disperses as it enters the drop, reflects off the inside of the far surface, and disperses further as it leaves.',
        'Red comes back at about 42° to the incoming sunlight and violet at about 40°, which is why red is on the outside of the bow. Those two angles follow from nothing but water’s refractive index for each colour.',
        'The angle changes very little for rays striking near the top of the drop, so light concentrates there — that concentration is what makes the bow bright at one angle.',
        'A rainbow is always seen with your back to the sun, in the direction opposite it.',
        'The reflection inside the drop is a partial one, not total internal reflection — some light passes straight out of the back and is simply not part of the bow.',
      ],
      ncertRef: 'NCERT Ch 10, §10.5, Fig 10.7',
    },
  },

  'P-19': {
    id: 'P-19',
    template: 'refraction-bench',
    config: {
      id: 'P-19',
      title: 'Refraction Through a Prism',
      scene: 'prism',
      incidence: { min: 5, max: 75, default: 35 },
      refractiveIndex: { min: 1.3, max: 1.9, default: 1.52 },
      apexAngle: { min: 20, max: 65, default: 40 },
      hint: 'Unlike a slab, a prism’s two faces are not parallel — so the second refraction adds to the first instead of cancelling it.',
    },
    explanation: {
      concept: 'A prism has two refracting surfaces set at an angle to each other, so a ray passing through is bent twice in the same direction. The total bending is called the angle of deviation.',
      keyPoints: [
        'The angle between the two refracting surfaces is the refracting angle, or angle of the prism.',
        'D = i + e − A, where i and e are the angles of incidence and emergence and A is the refracting angle.',
        'Increasing the refracting angle or the refractive index increases the deviation.',
        'Widen the prism far enough and the ray can no longer escape through the second face — it is totally internally reflected instead.',
      ],
      formula: 'D = i + e − A',
      ncertRef: 'NCERT Ch 10, §10.3, Fig 10.4',
    },
  },

  'P-20': {
    id: 'P-20',
    template: 'refraction-bench',
    config: {
      id: 'P-20',
      title: 'Dispersion of White Light',
      scene: 'dispersion',
      // Kept clear of the corner where violet is totally internally reflected
      // inside the prism and the spectrum comes out incomplete.
      incidence: { min: 15, max: 60, default: 26 },
      apexAngle: { min: 20, max: 44, default: 40 },
      hint: 'One ray of white light in, a spectrum out. Every colour follows exactly the same rule — they just have slightly different refractive indices.',
    },
    explanation: {
      concept: 'White light is a mixture of colours, and glass has a slightly different refractive index for each one. So each colour is deviated by a different amount and they emerge separated — a spectrum.',
      keyPoints: [
        'Violet has the shortest wavelength and the largest refractive index, so it is deviated the most.',
        'Red has the longest wavelength and the smallest refractive index, so it is deviated the least.',
        'The band of colours — red, orange, yellow, green, blue, indigo, violet — is called the spectrum.',
        'Nothing is added to the light by the prism: the colours were in the white light all along, and the prism only separates them.',
      ],
      ncertRef: 'NCERT Ch 10, §10.4, Fig 10.5',
    },
  },

  'P-21': {
    id: 'P-21',
    template: 'refraction-bench',
    config: {
      id: 'P-21',
      title: 'Recombination of the Spectrum',
      scene: 'recombination',
      incidence: { min: 15, max: 60, default: 25 },
      apexAngle: { min: 20, max: 44, default: 40 },
      hint: 'A second, inverted prism bends every colour back by the same amount the first one spread them — proving the prism was never adding colour. Watch the angle of deviation: it reads zero.',
    },
    explanation: {
      concept: 'Newton showed that a second prism, placed the other way up, brings the separated colours back together into white light. This proves the colours come from the light itself, not from the glass.',
      keyPoints: [
        'The second prism is inverted, so it deviates every colour in the opposite direction to the first.',
        'Because it deviates violet most and red least — exactly as the first prism did — the spread is undone.',
        'The colours close on each other as they cross the second prism and arrive at its far face together, so white light is what comes out of the glass — not a spectrum that whitens somewhere further along.',
        'The two prisms together act as a rectangular glass slab: the emergent white beam is parallel to the beam that went in, and the angle of deviation reads zero.',
        'If the prism were creating the colours, a second prism would spread them further, not recombine them.',
        'This is the experiment that established that white light is a mixture, rather than a pure colour of its own.',
      ],
      ncertRef: 'NCERT Ch 10, §10.4, Fig 10.6',
    },
  },
};
