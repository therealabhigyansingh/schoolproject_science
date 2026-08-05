import { describe, expect, it } from 'vitest';
import { ensureLightnessSeparation, hexToLab, hexToRgb, labToHex, mixLabWeighted, rgbToLab, rgbToHex } from './color.js';

describe('colour conversions', () => {
  it('round-trips RGB -> LAB -> RGB within rounding tolerance', () => {
    const cases = ['#3563e0', '#f5a30a', '#0b7cd6', '#ffffff', '#000000', '#7a2f9e'];
    for (const hex of cases) {
      const rgb = hexToRgb(hex);
      const lab = rgbToLab(rgb);
      const back = labToHex(lab);
      const backRgb = hexToRgb(back);
      expect(Math.abs(backRgb.r - rgb.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(backRgb.g - rgb.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(backRgb.b - rgb.b)).toBeLessThanOrEqual(1);
    }
  });

  it('pure white has L=100, a=0, b=0 in LAB', () => {
    const lab = hexToLab('#ffffff');
    expect(lab.l).toBeCloseTo(100, 0);
    expect(lab.a).toBeCloseTo(0, 0);
    expect(lab.b).toBeCloseTo(0, 0);
  });

  it('mixLabWeighted with a single 100% entry returns that colour', () => {
    const blue = hexToLab('#2f6fd6');
    const mixed = mixLabWeighted([{ lab: blue, weight: 1 }]);
    expect(mixed.l).toBeCloseTo(blue.l, 5);
    expect(mixed.a).toBeCloseTo(blue.a, 5);
    expect(mixed.b).toBeCloseTo(blue.b, 5);
  });

  it('mixing CuSO4-blue with water-clear stays a plausible blue, not a muddy grey', () => {
    // Regression guard for the exact failure mode PLAN.md §5.2 calls out:
    // naive RGB averaging of a saturated blue with white produces something
    // far too desaturated. In LAB, mixing should preserve most of the hue.
    const cuso4Blue = hexToLab('#2f6fd6');
    const water = hexToLab('#eef6ff');
    const mixed = mixLabWeighted([
      { lab: cuso4Blue, weight: 0.6 },
      { lab: water, weight: 0.4 },
    ]);
    const mixedHex = labToHex(mixed);
    const mixedRgb = hexToRgb(mixedHex);
    // Should still read as "blue": blue channel clearly dominant over red.
    expect(mixedRgb.b).toBeGreaterThan(mixedRgb.r + 20);
  });

  it('rgbToHex clamps and pads correctly', () => {
    expect(rgbToHex({ r: 0, g: 0, b: 0 })).toBe('#000000');
    expect(rgbToHex({ r: 255, g: 255, b: 255 })).toBe('#ffffff');
    expect(rgbToHex({ r: 300, g: -10, b: 128 })).toBe('#ff0080');
  });
});

describe('ensureLightnessSeparation', () => {
  const white = { l: 100, a: 0, b: 0 };
  const paleLiquid = { l: 95, a: -2, b: -4 };

  it('leaves a colour alone when it already contrasts', () => {
    const dark = { l: 30, a: 10, b: 20 };
    expect(ensureLightnessSeparation(dark, paleLiquid)).toEqual(dark);
  });

  it('separates a white precipitate from a near-colourless solution', () => {
    const result = ensureLightnessSeparation(white, paleLiquid);
    expect(Math.abs(result.l - paleLiquid.l)).toBeGreaterThanOrEqual(18);
  });

  it('keeps hue and chroma, so the colour still reads as itself', () => {
    const blue = { l: 92, a: -6, b: -18 };
    const result = ensureLightnessSeparation(blue, { l: 90, a: 0, b: 0 });
    expect(result.a).toBe(blue.a);
    expect(result.b).toBe(blue.b);
  });

  it('flips direction rather than running off the top of the range', () => {
    // Pushing white further towards lighter is impossible, so it must darken.
    const result = ensureLightnessSeparation(white, paleLiquid);
    expect(result.l).toBeLessThan(paleLiquid.l);
    expect(result.l).toBeGreaterThanOrEqual(0);
  });

  it('flips direction rather than running off the bottom of the range', () => {
    const black = { l: 0, a: 0, b: 0 };
    const result = ensureLightnessSeparation(black, { l: 5, a: 0, b: 0 });
    expect(result.l).toBeGreaterThan(5);
    expect(result.l).toBeLessThanOrEqual(100);
  });

  it('always achieves the requested separation, for any pair', () => {
    for (let a = 0; a <= 100; a += 7) {
      for (let b = 0; b <= 100; b += 11) {
        const result = ensureLightnessSeparation({ l: a, a: 3, b: -3 }, { l: b, a: 0, b: 0 }, 18);
        expect(Math.abs(result.l - b)).toBeGreaterThanOrEqual(18 - 1e-9);
        expect(result.l).toBeGreaterThanOrEqual(0);
        expect(result.l).toBeLessThanOrEqual(100);
      }
    }
  });
});
