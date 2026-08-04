import { describe, expect, it } from 'vitest';
import { hexToLab, hexToRgb, labToHex, mixLabWeighted, rgbToLab, rgbToHex } from './color.js';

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
