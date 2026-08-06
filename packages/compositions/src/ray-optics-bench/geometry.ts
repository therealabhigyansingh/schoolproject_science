import type { CurveType, ElementKind } from './config.js';

/**
 * Maps physics-space coordinates (element plane at x=0, principal axis at
 * y=0, New Cartesian convention) to screen/scene-graph space. x and y use
 * different scale factors deliberately, matching every optics textbook
 * diagram, which exaggerates the transverse (height) axis relative to the
 * longitudinal (distance) axis for legibility — this distorts angles but
 * not which points coincide, since the same linear map is applied to every
 * point before drawing.
 */
export const BENCH = {
  viewBoxWidth: 480,
  viewBoxHeight: 320,
  centreX: 300,
  axisY: 160,
  distanceScale: 2.6,
  heightScale: 6,
  apertureHalfHeight: 70,
};

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export function toScreen(physicsX: number, physicsY: number): ScreenPoint {
  return {
    x: BENCH.centreX + physicsX * BENCH.distanceScale,
    y: BENCH.axisY - physicsY * BENCH.heightScale,
  };
}

/** A shallow schematic arc for a curved mirror's surface — decorative, not used for ray-hit calculation. */
export function mirrorArcPath(type: CurveType, curveDepth = 16): string {
  const edgeX = type === 'concave' ? BENCH.centreX - curveDepth : BENCH.centreX + curveDepth;
  const top = { x: edgeX, y: BENCH.axisY - BENCH.apertureHalfHeight };
  const bottom = { x: edgeX, y: BENCH.axisY + BENCH.apertureHalfHeight };
  const control = { x: BENCH.centreX, y: BENCH.axisY };
  return `M ${top.x} ${top.y} Q ${control.x} ${control.y} ${bottom.x} ${bottom.y}`;
}

export function mirrorHatchLines(type: CurveType, curveDepth = 16, count = 7): { x1: number; y1: number; x2: number; y2: number }[] {
  const edgeX = type === 'concave' ? BENCH.centreX - curveDepth : BENCH.centreX + curveDepth;
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = BENCH.axisY - BENCH.apertureHalfHeight + t * (2 * BENCH.apertureHalfHeight);
    const x = (1 - t) * (1 - t) * edgeX + 2 * (1 - t) * t * BENCH.centreX + t * t * edgeX;
    lines.push({ x1: x, y1: y, x2: x + 10, y2: y + 6 });
  }
  return lines;
}

/** A flat vertical mirror line — the plane-mirror case has no curvature to draw. */
export function planeMirrorPath(): string {
  return `M ${BENCH.centreX} ${BENCH.axisY - BENCH.apertureHalfHeight} L ${BENCH.centreX} ${BENCH.axisY + BENCH.apertureHalfHeight}`;
}

/**
 * The standard textbook lens symbol: a vertical line with arrowhead "wings"
 * pointing outward (convex, converging) or inward (concave, diverging) at
 * each end.
 */
export function lensSymbolPaths(type: CurveType, wingWidth = 12, wingHeight = 16): string[] {
  const top = BENCH.axisY - BENCH.apertureHalfHeight;
  const bottom = BENCH.axisY + BENCH.apertureHalfHeight;
  const cx = BENCH.centreX;

  const spine = `M ${cx} ${top} L ${cx} ${bottom}`;

  const topWingY = type === 'convex' ? top + wingHeight : top;
  const topTipY = type === 'convex' ? top : top + wingHeight;
  const bottomWingY = type === 'convex' ? bottom - wingHeight : bottom;
  const bottomTipY = type === 'convex' ? bottom : bottom - wingHeight;

  const topWing = `M ${cx - wingWidth} ${topWingY} L ${cx} ${topTipY} L ${cx + wingWidth} ${topWingY}`;
  const bottomWing = `M ${cx - wingWidth} ${bottomWingY} L ${cx} ${bottomTipY} L ${cx + wingWidth} ${bottomWingY}`;

  return [spine, topWing, bottomWing];
}

/**
 * The lens as a piece of glass, rather than as the arrowed line that stands
 * for it.
 *
 * The symbol is what a physicist draws and what the ray construction needs,
 * but it is not what a lens looks like, and a student meeting it for the first
 * time has to be told that a line with arrows on is a lens at all. Drawing the
 * body behind the symbol gives them the shape — bulging in the middle for a
 * converging lens, pinched for a diverging one — with the symbol still on top
 * for the construction.
 */
export function lensBodyPath(type: CurveType, bulge = 15): string {
  const top = BENCH.axisY - BENCH.apertureHalfHeight;
  const bottom = BENCH.axisY + BENCH.apertureHalfHeight;
  const cx = BENCH.centreX;
  // A convex lens is two arcs bowing apart; a concave one is two bowing
  // together, with enough waist left that it is still a solid object.
  const waist = type === 'convex' ? bulge : 5;
  const outward = type === 'convex' ? bulge : -bulge * 0.55;

  return [
    `M ${cx - waist} ${top}`,
    `Q ${cx - waist - outward} ${BENCH.axisY} ${cx - waist} ${bottom}`,
    `L ${cx + waist} ${bottom}`,
    `Q ${cx + waist + outward} ${BENCH.axisY} ${cx + waist} ${top}`,
    'Z',
  ].join(' ');
}

export function elementLabel(elementKind: ElementKind, curveType: CurveType | undefined): string {
  if (elementKind === 'plane-mirror') return 'Plane mirror';
  if (elementKind === 'curved-mirror') return curveType === 'concave' ? 'Concave mirror' : 'Convex mirror';
  return curveType === 'convex' ? 'Convex lens' : 'Concave lens';
}

/** The hover tooltip for the optical element: what it is, and what it does to light. */
export function elementDescription(elementKind: ElementKind, curveType: CurveType | undefined): string {
  if (elementKind === 'plane-mirror') return 'Plane mirror — reflects light without converging or diverging it. The image is always virtual, erect and the same size.';
  if (elementKind === 'curved-mirror') {
    return curveType === 'concave'
      ? 'Concave mirror — reflecting surface curved inwards. Converging: parallel rays are reflected through the principal focus.'
      : 'Convex mirror — reflecting surface curved outwards. Diverging: reflected rays spread, so the image is always virtual, erect and diminished.';
  }
  return curveType === 'convex'
    ? 'Convex lens — thicker in the middle. Converging: parallel rays are brought together at the principal focus. Its power is positive.'
    : 'Concave lens — thinner in the middle. Diverging: parallel rays spread out, so the image is always virtual, erect and diminished. Its power is negative.';
}
