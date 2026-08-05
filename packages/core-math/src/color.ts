/**
 * Colour space conversions and perceptual mixing.
 *
 * PLAN.md §5.2: chemistry colour mixing must happen in CIELAB, not RGB —
 * naive RGB averaging of a blue CuSO4 solution and water produces a muddy
 * grey that reads as "wrong" to anyone who has seen the real reaction.
 * LAB mixing is still not a physically exact model of subtractive colour
 * (that would require reflectance spectra / Kubelka-Munk), but it is a large
 * step closer than RGB and is cheap enough to run every frame.
 */

export interface RgbColor {
  readonly r: number; // 0-255
  readonly g: number; // 0-255
  readonly b: number; // 0-255
  readonly a?: number; // 0-1, defaults to 1
}

export interface LabColor {
  readonly l: number; // 0-100
  readonly a: number; // typically -128..127
  readonly b: number; // typically -128..127
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const int = parseInt(full, 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
}

export function rgbToHex(c: RgbColor): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = (v: number) => clamp(v).toString(16).padStart(2, '0');
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`;
}

function srgbToLinear(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return v * 255;
}

// D65 reference white, CIE 1931 2-degree observer.
const REF_X = 95.047;
const REF_Y = 100.0;
const REF_Z = 108.883;

function labF(t: number): number {
  const delta = 6 / 29;
  return t > delta ** 3 ? Math.cbrt(t) : t / (3 * delta * delta) + 4 / 29;
}

function labFInv(t: number): number {
  const delta = 6 / 29;
  return t > delta ? t ** 3 : 3 * delta * delta * (t - 4 / 29);
}

export function rgbToLab(c: RgbColor): LabColor {
  const r = srgbToLinear(c.r);
  const g = srgbToLinear(c.g);
  const b = srgbToLinear(c.b);

  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) * 100;
  const y = (0.2126729 * r + 0.7151522 * g + 0.072175 * b) * 100;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) * 100;

  const fx = labF(x / REF_X);
  const fy = labF(y / REF_Y);
  const fz = labF(z / REF_Z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function labToRgb(c: LabColor): RgbColor {
  const fy = (c.l + 16) / 116;
  const fx = fy + c.a / 500;
  const fz = fy - c.b / 200;

  const x = REF_X * labFInv(fx);
  const y = REF_Y * labFInv(fy);
  const z = REF_Z * labFInv(fz);

  const xn = x / 100;
  const yn = y / 100;
  const zn = z / 100;

  const r = 3.2404542 * xn - 1.5371385 * yn - 0.4985314 * zn;
  const g = -0.969266 * xn + 1.8760108 * yn + 0.041556 * zn;
  const b = 0.0556434 * xn - 0.2040259 * yn + 1.0572252 * zn;

  return {
    r: linearToSrgb(r),
    g: linearToSrgb(g),
    b: linearToSrgb(b),
  };
}

export function hexToLab(hex: string): LabColor {
  return rgbToLab(hexToRgb(hex));
}

export function labToHex(lab: LabColor): string {
  return rgbToHex(labToRgb(lab));
}

/** Perceptual mix of two colours in LAB space. `t=0` is `a`, `t=1` is `b`. */
export function mixLab(a: LabColor, b: LabColor, t: number): LabColor {
  const clampedT = Math.max(0, Math.min(1, t));
  return {
    l: a.l + (b.l - a.l) * clampedT,
    a: a.a + (b.a - a.a) * clampedT,
    b: a.b + (b.b - a.b) * clampedT,
  };
}

/**
 * Mixes N colours weighted by concentration/volume, in LAB space. Weights
 * need not sum to 1 — they are normalised internally. This is the primitive
 * `Vessel.appearance()` (engine-chemistry) uses to combine substance colours.
 */
export function mixLabWeighted(entries: readonly { lab: LabColor; weight: number }[]): LabColor {
  const totalWeight = entries.reduce((sum, e) => sum + Math.max(0, e.weight), 0);
  if (totalWeight <= 0) return { l: 100, a: 0, b: 0 };
  let l = 0;
  let a = 0;
  let b = 0;
  for (const entry of entries) {
    const w = Math.max(0, entry.weight) / totalWeight;
    l += entry.lab.l * w;
    a += entry.lab.a * w;
    b += entry.lab.b * w;
  }
  return { l, a, b };
}

export function lighten(hex: string, amount: number): string {
  const lab = hexToLab(hex);
  return labToHex({ ...lab, l: Math.max(0, Math.min(100, lab.l + amount)) });
}

export function darken(hex: string, amount: number): string {
  return lighten(hex, -amount);
}

/** Relative luminance per WCAG 2.x, used for contrast-ratio checks. */
export function relativeLuminance(c: RgbColor): number {
  const lin = (v: number) => srgbToLinear(v);
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** WCAG contrast ratio between two colours (1..21). */
export function contrastRatio(a: RgbColor, b: RgbColor): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns `colour` nudged in lightness until it is at least `minDelta` L* away
 * from `against`, so the two stay tellable apart when drawn on top of one
 * another. Hue and chroma are untouched, so the result still reads as the same
 * colour — a white precipitate stays white-ish rather than turning blue.
 *
 * This exists because scientific accuracy and legibility genuinely conflict
 * here: barium sulfate really is white and it really does form in a
 * near-colourless solution, so drawing both at their true colours is correct
 * and completely unreadable. Textbook diagrams make the same trade every time
 * they outline a white precipitate in grey.
 *
 * Prefers to move *away* from mid-grey — a solid usually reads better as a
 * shade against a pale liquid — and flips direction when the first choice
 * would run past the end of the L* range.
 */
export function ensureLightnessSeparation(colour: LabColor, against: LabColor, minDelta = 18): LabColor {
  const delta = colour.l - against.l;
  if (Math.abs(delta) >= minDelta) return colour;

  // Tie-break away from whichever end of the range is further off, so there is
  // always somewhere to go.
  const direction = delta !== 0 ? Math.sign(delta) : against.l > 50 ? -1 : 1;
  const preferred = against.l + direction * minDelta;
  if (preferred >= 0 && preferred <= 100) return { ...colour, l: preferred };

  const fallback = against.l - direction * minDelta;
  return { ...colour, l: Math.min(100, Math.max(0, fallback)) };
}
