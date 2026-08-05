/**
 * Refraction bench template (PLAN.md §6.9). One simulation engine for every
 * Ch 9/10 refraction figure: the scene name selects which body the ray is
 * pushed through, and everything else — tracing, artwork, controls, readouts —
 * is shared.
 *
 * These are one template rather than six because the interesting part, the
 * surface interaction, is identical in all of them. A glass slab is a
 * rectangle, a prism is a triangle, dispersion is the prism traced once per
 * wavelength, and recombination is that plus a second inverted prism.
 */

import type { RangeSpec } from '../shared/range.js';

export type RefractionScene =
  /** Flat boundary between two media: Snell's law, critical angle, TIR (P-08). */
  | 'interface'
  /** Rectangular glass slab: emergent ray parallel, laterally shifted (P-07). */
  | 'slab'
  /** Triangular prism: angle of deviation (P-19). */
  | 'prism'
  /** Prism traced once per visible wavelength: a spectrum (P-20). */
  | 'dispersion'
  /** Dispersing prism plus an inverted one that recombines the spectrum (P-21). */
  | 'recombination'
  /** Coin in a beaker: real depth versus apparent depth (P-09). */
  | 'apparent-depth'
  /**
   * A single raindrop: refract in, total internal reflection off the back,
   * refract out — traced per wavelength, which is a rainbow (P-22).
   *
   * The drop is a circle, and the tracer takes polygons; a many-sided regular
   * polygon is close enough that the emergent angles land within a fraction of
   * a degree of the textbook 42°, and it costs nothing over a special case.
   */
  | 'raindrop';

export interface RefractionBenchConfig {
  readonly id: string;
  readonly title: string;
  readonly scene: RefractionScene;
  /** Angle of incidence in degrees, measured from the normal. */
  readonly incidence?: RangeSpec;
  /** Refractive index of the body. Ignored by `dispersion`/`recombination`, which derive it per wavelength. */
  readonly refractiveIndex?: RangeSpec;
  /** Refracting (apex) angle of the prism, in degrees. `prism` scenes only. */
  readonly apexAngle?: RangeSpec;
  /** Real depth of the coin, in stage units. `apparent-depth` only. */
  readonly depth?: RangeSpec;
  /**
   * Where the ray strikes the drop, as a fraction of its radius from the
   * centre. `raindrop` only — it is the one thing that decides which colour
   * comes back towards the observer.
   */
  readonly impactParameter?: RangeSpec;
  /** Offer a control to send the ray from inside the denser medium. `interface` only. */
  readonly allowRayFromDenser?: boolean;
  readonly hint?: string;
}
