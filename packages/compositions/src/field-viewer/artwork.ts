import type { Vec2 } from '@sci/core-math';
import type { SceneNode } from '@sci/kernel';
import type { FieldSourceKind } from './config.js';
import { CENTRE, LOOP, MAGNET, SOLENOID } from './geometry.js';

/**
 * The drawn body of each field source — the magnet, the wire, the coil.
 * Separate from `geometry.ts` (which decides where the physics elements sit)
 * so the picture and the model can't drift: both read the same constants.
 */

const NORTH = 'var(--sci-pole-north, #dc2626)';
const SOUTH = 'var(--sci-pole-south, #2563eb)';
const METAL = 'var(--sci-conductor, #6b7280)';

function barMagnetArt(reversed: boolean): SceneNode[] {
  const half = MAGNET.length / 2;
  const h = MAGNET.bodyHeight;
  const leftIsNorth = reversed;
  return [
    {
      type: 'rect',
      id: 'src-magnet-left',
      x: CENTRE.x - half,
      y: CENTRE.y - h / 2,
      width: half,
      height: h,
      fill: leftIsNorth ? NORTH : SOUTH,
      stroke: 'var(--border-strong)',
      strokeWidth: 1.5,
    },
    {
      type: 'rect',
      id: 'src-magnet-right',
      x: CENTRE.x,
      y: CENTRE.y - h / 2,
      width: half,
      height: h,
      fill: leftIsNorth ? SOUTH : NORTH,
      stroke: 'var(--border-strong)',
      strokeWidth: 1.5,
    },
    {
      type: 'text',
      id: 'src-magnet-left-label',
      x: CENTRE.x - half / 2,
      y: CENTRE.y + 6,
      text: leftIsNorth ? 'N' : 'S',
      fontSize: 17,
      fontWeight: 700,
      fill: '#ffffff',
      textAnchor: 'middle',
    },
    {
      type: 'text',
      id: 'src-magnet-right-label',
      x: CENTRE.x + half / 2,
      y: CENTRE.y + 6,
      text: leftIsNorth ? 'S' : 'N',
      fontSize: 17,
      fontWeight: 700,
      fill: '#ffffff',
      textAnchor: 'middle',
    },
  ];
}

/** A conductor seen end-on: a dot for current out of the page, a cross for into it. */
function wireCrossSection(id: string, at: Vec2, outOfPage: boolean, r = 9): SceneNode[] {
  const nodes: SceneNode[] = [
    { type: 'circle', id: `${id}-body`, cx: at.x, cy: at.y, r, fill: 'var(--surface-raised)', stroke: METAL, strokeWidth: 2 },
  ];
  if (outOfPage) {
    nodes.push({ type: 'circle', id: `${id}-dot`, cx: at.x, cy: at.y, r: 3, fill: METAL });
  } else {
    const d = r * 0.55;
    nodes.push({
      type: 'path',
      id: `${id}-cross`,
      d: `M ${at.x - d} ${at.y - d} L ${at.x + d} ${at.y + d} M ${at.x + d} ${at.y - d} L ${at.x - d} ${at.y + d}`,
      stroke: METAL,
      strokeWidth: 2,
      fill: 'none',
    });
  }
  return nodes;
}

function straightWireArt(outOfPage: boolean): SceneNode[] {
  return [
    ...wireCrossSection('src-wire', CENTRE, outOfPage, 11),
    {
      type: 'text',
      id: 'src-wire-label',
      x: CENTRE.x,
      y: CENTRE.y + 30,
      text: outOfPage ? 'current out of the page' : 'current into the page',
      fontSize: 11,
      fill: 'var(--text-tertiary)',
      textAnchor: 'middle',
    },
  ];
}

function loopArt(outOfPage: boolean): SceneNode[] {
  return [
    // The loop drawn in perspective — a narrow ellipse, as the textbook draws it.
    {
      type: 'ellipse',
      id: 'src-loop-outline',
      cx: CENTRE.x,
      cy: CENTRE.y,
      rx: 22,
      ry: LOOP.radius,
      fill: 'none',
      stroke: METAL,
      strokeWidth: 2,
    },
    ...wireCrossSection('src-loop-top', { x: CENTRE.x, y: CENTRE.y - LOOP.radius }, outOfPage),
    ...wireCrossSection('src-loop-bottom', { x: CENTRE.x, y: CENTRE.y + LOOP.radius }, !outOfPage),
  ];
}

function solenoidArt(turns: number, outOfPage: boolean): SceneNode[] {
  const count = Math.max(1, Math.round(turns));
  const nodes: SceneNode[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = CENTRE.x - SOLENOID.length / 2 + t * SOLENOID.length;
    nodes.push({
      type: 'ellipse',
      id: `src-coil-${i}`,
      cx: x,
      cy: CENTRE.y,
      rx: 7,
      ry: SOLENOID.radius,
      fill: 'none',
      stroke: METAL,
      strokeWidth: 2,
    });
  }
  // Mark the current direction on the near and far sides of the winding.
  nodes.push(
    ...wireCrossSection('src-coil-top', { x: CENTRE.x, y: CENTRE.y - SOLENOID.radius }, outOfPage, 7),
    ...wireCrossSection('src-coil-bottom', { x: CENTRE.x, y: CENTRE.y + SOLENOID.radius }, !outOfPage, 7),
  );
  return nodes;
}

export function sourceArtwork(kind: FieldSourceKind, params: { turns: number; reversed: boolean }): SceneNode[] {
  const outOfPage = !params.reversed;
  switch (kind) {
    case 'bar-magnet':
      return barMagnetArt(params.reversed);
    case 'straight-wire':
      return straightWireArt(outOfPage);
    case 'loop':
      return loopArt(outOfPage);
    case 'solenoid':
      return solenoidArt(params.turns, outOfPage);
  }
}

/**
 * The compass: a needle whose red half points along the field, in a housing.
 * Drawn as a rotated group so the sim only has to supply an angle.
 */
export function compassArt(at: Vec2, angleDeg: number | null): SceneNode[] {
  const r = 18;
  const nodes: SceneNode[] = [
    { type: 'circle', id: 'compass-housing', cx: at.x, cy: at.y, r, fill: 'var(--surface-raised)', stroke: 'var(--border-strong)', strokeWidth: 2, opacity: 0.95 },
  ];
  if (angleDeg === null) {
    // A neutral point: no field, so no direction to point in. Say so rather
    // than leaving the needle at whatever it happened to be showing.
    nodes.push({
      type: 'text',
      id: 'compass-null',
      x: at.x,
      y: at.y + 4,
      text: '—',
      fontSize: 14,
      fill: 'var(--text-tertiary)',
      textAnchor: 'middle',
    });
    return nodes;
  }
  const needle: SceneNode = {
    type: 'group',
    id: 'compass-needle',
    transform: `translate(${at.x} ${at.y}) rotate(${angleDeg})`,
    children: [
      { type: 'polygon', id: 'compass-needle-north', points: [[r - 3, 0], [-2, -4], [-2, 4]], fill: NORTH },
      { type: 'polygon', id: 'compass-needle-south', points: [[-(r - 3), 0], [2, -4], [2, 4]], fill: SOUTH },
      { type: 'circle', id: 'compass-pivot', cx: 0, cy: 0, r: 2.5, fill: 'var(--border-strong)' },
    ],
  };
  nodes.push(needle);
  return nodes;
}
