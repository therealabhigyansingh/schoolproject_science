import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ANATOMY_PLATES, type PlateId } from './plates.js';

/**
 * The coordinate system a config writes its part positions in has to be the
 * one the drawing actually has. `plates.ts` declares it, and
 * `tools/build-anatomy-plates.mjs` derives it from the source SVG — so this
 * reads the source files directly and checks the declaration against them.
 *
 * Without it, dropping a differently-sized drawing in over an old one would
 * silently move every label on that plate, and the first sign of it would be a
 * diagram with the names in the wrong places in front of a class.
 *
 * The viewBox is re-derived here rather than imported from the build script:
 * an independent reading is what makes this a check rather than a restatement.
 */

const SOURCE_DIR = fileURLToPath(new URL('../../../../SVGS/', import.meta.url));

/** CSS absolute units in px, for the drawings sized in mm or inches. */
const UNIT_PX: Record<string, number> = { px: 1, pt: 96 / 72, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, '': 1 };

function viewBoxOf(svg: string): number[] {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0];
  if (!root) throw new Error('no <svg> root');

  const declared = /\bviewBox\s*=\s*"([^"]*)"/i.exec(root)?.[1];
  if (declared) return declared.trim().split(/[\s,]+/).map(Number);

  const size = (name: string): number => {
    const raw = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i').exec(root)?.[1] ?? '';
    const match = /^\s*(-?[\d.]+)\s*(px|pt|pc|mm|cm|in)?\s*$/.exec(raw);
    if (!match) throw new Error(`no viewBox and no usable ${name}`);
    return Number.parseFloat(match[1] as string) * (UNIT_PX[match[2] ?? ''] as number);
  };
  return [0, 0, size('width'), size('height')];
}

const ids = Object.keys(ANATOMY_PLATES) as PlateId[];

describe('anatomy plates', () => {
  it.each(ids)('%s names a source drawing that is actually in SVGS/', (id) => {
    expect(existsSync(`${SOURCE_DIR}${ANATOMY_PLATES[id].source}`)).toBe(true);
  });

  it.each(ids)('%s declares the viewBox its source drawing actually has', (id) => {
    const source = readFileSync(`${SOURCE_DIR}${ANATOMY_PLATES[id].source}`, 'utf8');
    expect(viewBoxOf(source)).toEqual([...ANATOMY_PLATES[id].viewBox]);
  });

  it.each(ids)('%s is served from the path the build script writes it to', (id) => {
    expect(ANATOMY_PLATES[id].url).toBe(`/anatomy/${id}.svg`);
  });

  it('every plate says where it came from, since these are donated drawings', () => {
    for (const id of ids) expect(ANATOMY_PLATES[id].credit).toMatch(/\S/);
  });
});
