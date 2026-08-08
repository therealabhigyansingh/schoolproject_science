/**
 * Prepares the anatomy plates the anatomy-viewer template draws on.
 *
 * The drawings in `SVGS/` are donated diagrams, not assets authored for this
 * app: they arrive at inconsistent sizes, several carry no viewBox at all, and
 * most carry their own baked-in labels — in several cases in the wrong
 * language, at a size unreadable from the back of a classroom, and in a
 * typeface that is not the app's. This normalises them:
 *
 *   1. Every plate gets an explicit viewBox, so a part named at (390, 620) in
 *      a config lands at (390, 620) on the drawing.
 *   2. The root width/height are dropped, so the plate scales to whatever box
 *      the stage gives it instead of insisting on its natural size.
 *   3. The drawing's own text is removed, because the template supplies the
 *      labels — in NCERT vocabulary, in the app's type, revealable one at a
 *      time, and hideable so a class can be asked to name the parts. Leaving
 *      both sets on would double every label.
 *
 * Run by `pnpm dev` and `pnpm build` in apps/web. Output is generated — it is
 * gitignored, and this script is the only thing that writes it.
 *
 * The viewBox each plate ends up with is also declared in the template's
 * `plates.ts`, and `plates.test.ts` re-derives it from these same source files
 * and fails if the two ever drift apart.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = join(ROOT, 'SVGS');
const OUT_DIR = join(ROOT, 'apps', 'web', 'public', 'anatomy');

const PLATES_TS = join(ROOT, 'packages', 'compositions', 'src', 'anatomy-viewer', 'plates.ts');

/**
 * Plate id -> source file, read from the template's own plate registry.
 *
 * That registry is the single source of truth — it is what the simulations
 * import, and it carries each plate's viewBox and credit alongside. Keeping a
 * second copy of the list here would mean a plate could be added to one and
 * not the other, and the failure would be a blank diagram at runtime. A
 * regex is enough to read it: the file is a flat list of literals, and a shape
 * this script does not recognise throws below rather than being skipped.
 */
function plateSources() {
  const ts = readFileSync(PLATES_TS, 'utf8');
  const found = {};
  // `\s` throughout rather than literal newlines: the checkout may have either
  // line ending, and a build that silently finds nothing is the failure mode
  // this function exists to prevent.
  for (const [, id, block] of ts.matchAll(/\n\s*'?([\w-]+)'?:\s*\{([\s\S]*?)\n\s*\},/g)) {
    const source = /\bsource:\s*'([^']+)'/.exec(block)?.[1];
    if (!source) continue;
    found[id] = {
      source,
      stripRects: /\bstripRects:\s*true/.test(block),
      stripBoxes: /\bstripBoxes:\s*true/.test(block),
      stripGlyphs: /\bstripGlyphs:\s*true/.test(block),
    };
  }
  if (Object.keys(found).length === 0) {
    throw new Error(`Could not read any plates from ${PLATES_TS} — has its shape changed?`);
  }
  return found;
}

/** CSS absolute units, in px, for reading a `width="210mm"` style root. */
const UNIT_PX = { px: 1, pt: 96 / 72, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, '': 1 };

function toPx(value) {
  if (!value) return null;
  const match = /^\s*(-?[\d.]+)\s*(px|pt|pc|mm|cm|in)?\s*$/.exec(value);
  if (!match) return null;
  const n = Number.parseFloat(match[1]);
  const unit = UNIT_PX[match[2] ?? ''];
  return Number.isFinite(n) && unit ? n * unit : null;
}

function rootTag(svg) {
  const match = /<svg\b[^>]*>/i.exec(svg);
  if (!match) throw new Error('no <svg> root element');
  return match[0];
}

function attr(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i').exec(tag);
  return match ? match[1] : null;
}

/**
 * The plate's coordinate system: its declared viewBox, or one synthesised from
 * its width/height for the drawings that never had one.
 */
export function viewBoxOf(svg) {
  const tag = rootTag(svg);
  const declared = attr(tag, 'viewBox');
  if (declared) {
    const parts = declared.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) return parts;
  }
  const width = toPx(attr(tag, 'width'));
  const height = toPx(attr(tag, 'height'));
  if (width === null || height === null) throw new Error('no viewBox and no usable width/height to synthesise one from');
  return [0, 0, width, height];
}

/**
 * Removes the drawing's own labels.
 *
 * `<text>` cannot nest, so a non-greedy match is exact rather than merely
 * close; the lookahead stops `<text` from also matching `<textPath`. The
 * `<switch>`/`<g systemLanguage>` scaffolding the translated Commons diagrams
 * use is left in place — emptied of text it renders nothing, and removing it
 * would mean tracking which branch each stray element belonged to.
 */
function stripText(svg) {
  return svg
    .replace(/<text(?=[\s/>])[^>]*>[\s\S]*?<\/text\s*>/gi, '')
    .replace(/<text(?=[\s/>])[^>]*\/>/gi, '')
    .replace(/<flowRoot(?=[\s/>])[^>]*>[\s\S]*?<\/flowRoot\s*>/gi, '');
}

/** The coloured cards some of these drawings put behind their own labels. */
function stripRects(svg) {
  return svg.replace(/<rect(?=[\s/>])[^>]*\/>/gi, '').replace(/<rect(?=[\s/>])[^>]*>[\s\S]*?<\/rect\s*>/gi, '');
}

/**
 * The same label frames again, on the drawings that drew them as paths rather
 * than as rectangles — plus the straight leader lines that ran to them.
 *
 * The rule is "a path with no curve in it and only a handful of points", which
 * is a box outline or a ruled line and nothing else: anatomy is drawn with
 * curves. Opt-in per plate, because a drawing that used straight segments for
 * something real would lose it.
 */
function stripBoxes(svg) {
  return svg.replace(/<path(?=[\s/>])[^>]*>/gi, (tag) => {
    const d = /\bd\s*=\s*"([^"]*)"/i.exec(tag)?.[1];
    if (!d || /[CcSsQqTtAa]/.test(d)) return tag;
    const points = d.match(/-?[\d.]+/g) ?? [];
    return points.length >= 4 && points.length <= 12 ? '' : tag;
  });
}

/**
 * Removes labels that were converted to outlines before the file was saved, so
 * there is no `<text>` left to strip.
 *
 * Identified by their **id**, not by their styling. The editor that made these
 * files names a text object `text1234` or `flowRoot1234` and keeps that id when
 * it converts the letters to outlines, so the id is a record of what the shape
 * used to be. Styling looked like the obvious signal and is not one: the
 * villus plate's anatomy is drawn with paths that carry a full font declaration
 * they never used, and stripping on that basis deleted the drawing.
 *
 * Whole subtrees go, because on some files the text object is a group of
 * one-path-per-glyph.
 */
function stripGlyphs(svg) {
  const TEXT_ID = /\bid\s*=\s*"(?:text|flowRoot|tspan)[\w-]*"/i;
  const openingTag = /^<\s*(\/?)\s*([a-zA-Z][\w:-]*)/;
  let out = '';
  let i = 0;

  while (i < svg.length) {
    const start = svg.indexOf('<', i);
    if (start === -1) {
      out += svg.slice(i);
      break;
    }
    out += svg.slice(i, start);
    const end = svg.indexOf('>', start);
    if (end === -1) {
      out += svg.slice(start);
      break;
    }

    const tag = svg.slice(start, end + 1);
    const name = openingTag.exec(tag)?.[2];
    const isText = (name === 'g' || name === 'path') && TEXT_ID.test(tag);
    if (!isText) {
      out += tag;
      i = end + 1;
      continue;
    }
    if (/\/\s*>$/.test(tag)) {
      i = end + 1;
      continue;
    }

    // Skip the whole subtree, tracking nesting of same-named elements.
    let depth = 1;
    let cursor = end + 1;
    while (cursor < svg.length && depth > 0) {
      const next = svg.indexOf('<', cursor);
      if (next === -1) break;
      const nextEnd = svg.indexOf('>', next);
      if (nextEnd === -1) break;
      const inner = svg.slice(next, nextEnd + 1);
      const parsed = openingTag.exec(inner);
      if (parsed?.[2] === name) {
        if (parsed[1] === '/') depth--;
        else if (!/\/\s*>$/.test(inner)) depth++;
      }
      cursor = nextEnd + 1;
    }
    i = cursor;
  }
  return out;
}

function normalise(svg, options = {}) {
  const [x, y, w, h] = viewBoxOf(svg);
  const original = rootTag(svg);

  // Rebuilt rather than patched: the sources disagree about attribute order,
  // quoting and which of width/height/viewBox they even carry.
  const kept = original
    .replace(/\s+\b(width|height|viewBox)\s*=\s*"[^"]*"/gi, '')
    .replace(/\s*\/?>$/, '');
  const replacement = `${kept} viewBox="${x} ${y} ${w} ${h}">`;

  let body = stripText(svg.slice(svg.indexOf(original) + original.length));
  if (options.stripRects) body = stripRects(body);
  if (options.stripBoxes) body = stripBoxes(body);
  if (options.stripGlyphs) body = stripGlyphs(body);

  return `${svg.slice(0, svg.indexOf(original))}${replacement}${body}`;
}

/**
 * Writes a plate, retrying briefly if the file system says no.
 *
 * Two things routinely hold these files open on the machine this is developed
 * on: the OneDrive sync client, and a `pnpm dev` server that has served the
 * plate to a browser. Both let go within a moment. Failing the whole build on
 * a transient EPERM would mean a developer with the app running could not
 * rebuild the assets that app is using.
 */
function writePlate(path, contents) {
  for (let attempt = 0; ; attempt++) {
    try {
      writeFileSync(path, contents, 'utf8');
      return true;
    } catch (error) {
      if (error.code !== 'EPERM' && error.code !== 'EBUSY') throw error;
      if (attempt >= 4) {
        console.warn(`  ! ${path} is locked by another process — left as it was`);
        return false;
      }
      // Synchronous, because this script is a build step that must finish
      // before Vite starts, and a busy wait of a few hundred ms is cheaper
      // than making the whole pipeline async for an edge case.
      const until = Date.now() + 250 * (attempt + 1);
      while (Date.now() < until) {
        /* wait */
      }
    }
  }
}

function main() {
  const plates = plateSources();

  // Files are overwritten in place and stale ones removed one by one, rather
  // than clearing the directory first: this repo lives in a synced OneDrive
  // folder, and removing a directory the sync client happens to have open
  // fails with EPERM — intermittently, which is the worst way to fail.
  mkdirSync(OUT_DIR, { recursive: true });

  const available = new Set(readdirSync(SOURCE_DIR));
  const missing = Object.entries(plates).filter(([, plate]) => !available.has(plate.source));
  if (missing.length > 0) {
    // Loud rather than silent: a missing plate is a blank simulation, and a
    // blank simulation is only discovered in front of a class.
    throw new Error(`Missing source drawings in SVGS/:\n${missing.map(([id, plate]) => `  ${id} -> ${plate.source}`).join('\n')}`);
  }

  let locked = 0;
  for (const [id, plate] of Object.entries(plates)) {
    const source = readFileSync(join(SOURCE_DIR, plate.source), 'utf8');
    const out = normalise(source, plate);
    const [x, y, w, h] = viewBoxOf(source);
    if (writePlate(join(OUT_DIR, `${id}.svg`), out)) {
      console.log(`  ${id.padEnd(22)} viewBox="${x} ${y} ${w} ${h}"  ${(out.length / 1024).toFixed(0)} kB`);
    } else {
      locked++;
    }
  }
  // A plate that has been renamed or dropped should not stay on disk, where it
  // would keep working locally and 404 for everyone else.
  const expected = new Set(Object.keys(plates).map((id) => `${id}.svg`));
  for (const file of readdirSync(OUT_DIR)) {
    if (file.endsWith('.svg') && !expected.has(file)) {
      rmSync(join(OUT_DIR, file), { force: true });
      console.log(`  removed stale ${file}`);
    }
  }

  console.log(`anatomy plates: ${Object.keys(plates).length - locked} of ${Object.keys(plates).length} written to apps/web/public/anatomy/`);
  if (locked > 0) {
    console.warn(`${locked} plate(s) could not be rewritten because something has them open. Stop any running dev server and run this again.`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main();
}
