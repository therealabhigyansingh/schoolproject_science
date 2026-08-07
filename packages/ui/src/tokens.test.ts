import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The palette, checked rather than asserted in a comment.
 *
 * A design token file is the one place in this project where a careless edit
 * is invisible until someone at the back of a classroom cannot read the
 * screen. Contrast is a computable property, so it is computed: change a
 * brand step to something prettier and the build tells you which pairing it
 * broke, in numbers, before it reaches a projector.
 */

const CSS = readFileSync(fileURLToPath(new URL('./tokens.css', import.meta.url)), 'utf8');

/** Every `--name: value` in one `:root...{ }` block, later blocks overriding earlier. */
function tokensOf(selector: string): Map<string, string> {
  const block = new RegExp(`${selector.replace(/[[\]]/g, '\\$&')}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(CSS);
  if (!block) throw new Error(`No ${selector} block in tokens.css`);
  const found = new Map<string, string>();
  for (const [, name, value] of (block[1] as string).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    found.set(name as string, (value as string).trim());
  }
  return found;
}

/** `:root` carries the dark values; the light theme is an override on top of them. */
const DARK = tokensOf(':root');
const LIGHT = new Map([...DARK, ...tokensOf(":root[data-theme='light']")]);

/** Resolves a token to a hex colour, following `var(--x)` chains. */
function resolve(name: string, theme: Map<string, string>): string {
  let value = theme.get(name);
  for (let hops = 0; value?.startsWith('var(') && hops < 10; hops++) {
    value = theme.get(value.slice(4, -1).trim());
  }
  if (!value || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`${name} is not a plain hex colour: ${String(value)}`);
  return value;
}

/** WCAG 2.1 relative luminance. */
function luminance(hex: string): number {
  const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** WCAG AA: 4.5 for body text, 3 for large text and for the shapes of controls. */
const TEXT = 4.5;
const SHAPE = 3;

const THEMES: readonly [string, Map<string, string>][] = [
  ['light', LIGHT],
  ['dark', DARK],
];

describe('design tokens — text is readable on the surface it sits on', () => {
  const pairs: readonly [string, string, number][] = [
    ['--text-primary', '--surface-raised', TEXT],
    ['--text-primary', '--surface-canvas', TEXT],
    ['--text-primary', '--surface-sunken', TEXT],
    ['--text-secondary', '--surface-raised', TEXT],
    ['--text-secondary', '--surface-canvas', TEXT],
    ['--text-tertiary', '--surface-raised', TEXT],
    ['--text-tertiary', '--surface-canvas', TEXT],
    ['--text-link', '--surface-raised', TEXT],
    ['--text-link', '--surface-canvas', TEXT],
    // The primary button: white on brand, which is the pairing most likely to
    // be broken by someone reaching for a softer blue.
    ['--text-on-brand', '--brand-600', TEXT],
    ['--text-on-brand', '--brand-700', TEXT],
    // Status chips, each on its own background.
    ['--status-ready-text', '--status-ready-bg', TEXT],
    ['--status-planned-text', '--status-planned-bg', TEXT],
    ['--status-showcase-text', '--status-showcase-bg', TEXT],
    ['--accent-on-light-text', '--accent-on-light-bg', TEXT],
    // The two tinted boxes: the blue instruction/formula/slider-value one and
    // the yellow "try this" one. These are the pairs a theme flip breaks, since
    // a pale wash that is a soft tint on white is a floodlight on a dark page.
    ['--info-text', '--info-bg', TEXT],
    ['--hint-text', '--hint-bg', TEXT],
    // Text drawn inside a simulation, which sits on the tinted stage.
    ['--text-secondary', '--surface-stage', TEXT],
    ['--text-tertiary', '--surface-stage', TEXT],
  ];

  for (const [theme, tokens] of THEMES) {
    for (const [fg, bg, minimum] of pairs) {
      it(`${theme}: ${fg} on ${bg}`, () => {
        const ratio = contrast(resolve(fg, tokens), resolve(bg, tokens));
        expect(ratio, `${ratio.toFixed(2)}:1, needs ${minimum}:1`).toBeGreaterThanOrEqual(minimum);
      });
    }
  }
});

describe('design tokens — controls are visible as shapes', () => {
  // Not text, so 3:1 — but a slider you cannot see the fill of is a slider you
  // cannot read the value off, which is the whole job of the control.
  const pairs: readonly [string, string][] = [
    ['--brand-500', '--surface-raised'],
    ['--brand-500', '--surface-canvas'],
    ['--focus-ring', '--surface-raised'],
    // The ink a simulation draws outlines with. Held to this and --border-strong
    // is not, which is the entire reason they are separate tokens: a panel
    // border is furniture, and the casing that makes a white beam visible is
    // part of the diagram.
    ['--sci-outline', '--surface-stage'],
    ['--sci-outline', '--surface-raised'],
  ];

  for (const [theme, tokens] of THEMES) {
    for (const [fg, bg] of pairs) {
      it(`${theme}: ${fg} against ${bg}`, () => {
        const ratio = contrast(resolve(fg, tokens), resolve(bg, tokens));
        expect(ratio, `${ratio.toFixed(2)}:1, needs ${SHAPE}:1`).toBeGreaterThanOrEqual(SHAPE);
      });
    }
  }
});

describe('design tokens — the theme is chosen here, not by the machine', () => {
  it('does not hand the interface over to the operating system', () => {
    // Two teachers on two laptops demonstrating the same activity should see
    // the same screen. Both themes are named and available; neither is picked
    // for them by a system setting they may not know they have on.
    expect(CSS).not.toContain('prefers-color-scheme: dark');
    expect(CSS).toContain("data-theme='dark'");
    expect(CSS).toContain("data-theme='light'");
  });

  it('defaults to dark', () => {
    expect(luminance(resolve('--surface-canvas', DARK))).toBeLessThan(0.05);
    expect(luminance(resolve('--text-primary', DARK))).toBeGreaterThan(0.5);
  });

  it('names dark explicitly to exactly what the default already is', () => {
    // Otherwise switching a page to light and back would land somewhere that
    // is not where it started.
    for (const token of ['--surface-canvas', '--surface-raised', '--surface-stage', '--text-primary', '--border-interactive', '--sci-outline']) {
      expect(resolve(token, DARK), token).toBe(resolve(token, new Map([...DARK, ...tokensOf(":root[data-theme='dark']")])));
    }
  });

  it('sets a simulation apart from the card it is drawn on, in both themes', () => {
    // And in the light theme the stage is tinted for a second reason: an
    // undispersed beam, a precipitate and magnesium oxide smoke are all white,
    // and all invisible on a white page unless the paper moves out of the way.
    for (const [theme, tokens] of THEMES) {
      expect(resolve('--surface-stage', tokens), theme).not.toBe(resolve('--surface-raised', tokens));
      expect(contrast(resolve('--sci-white-light', tokens), resolve('--surface-stage', tokens)), theme).toBeGreaterThan(1.02);
    }
    expect(resolve('--surface-raised', LIGHT)).toBe('#ffffff');
    expect(luminance(resolve('--surface-stage', LIGHT))).toBeLessThan(luminance('#ffffff'));
  });
});
