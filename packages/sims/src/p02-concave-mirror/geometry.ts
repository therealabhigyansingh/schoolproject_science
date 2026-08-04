import type { MirrorType } from '@sci/engine-physics';

/**
 * Maps physics-space coordinates (pole at x=0, principal axis at y=0, New
 * Cartesian convention) to screen/scene-graph space. x and y use different
 * scale factors deliberately — every optics textbook diagram exaggerates
 * the transverse (height) axis relative to the longitudinal (distance)
 * axis for legibility. This distorts angles but NOT which points coincide,
 * since the same linear map is applied to every point (object, image, foci,
 * ray-mirror intersections) before drawing.
 */
export const BENCH = {
  viewBoxWidth: 480,
  viewBoxHeight: 320,
  poleX: 370,
  axisY: 160,
  distanceScale: 3.2,
  heightScale: 6,
  apertureHalfHeight: 70,
};

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export function toScreen(physicsX: number, physicsY: number): ScreenPoint {
  return {
    x: BENCH.poleX + physicsX * BENCH.distanceScale,
    y: BENCH.axisY - physicsY * BENCH.heightScale,
  };
}

/** A shallow schematic arc for the mirror surface — decorative, not used for any ray-hit calculation (rays.ts uses the true paraxial x=0 plane). */
export function mirrorArcPath(type: MirrorType, curveDepth = 16): string {
  const edgeX = type === 'concave' ? BENCH.poleX - curveDepth : BENCH.poleX + curveDepth;
  const top = { x: edgeX, y: BENCH.axisY - BENCH.apertureHalfHeight };
  const bottom = { x: edgeX, y: BENCH.axisY + BENCH.apertureHalfHeight };
  const control = { x: BENCH.poleX, y: BENCH.axisY };
  return `M ${top.x} ${top.y} Q ${control.x} ${control.y} ${bottom.x} ${bottom.y}`;
}

/**
 * Short diagonal hatch marks along the back of the mirror arc — the
 * standard "opaque backing" convention in textbook diagrams. The reflective
 * surface always faces the object (toward -x), so the backing always
 * extends toward +x, regardless of whether the mirror curves concave or
 * convex — only the arc's own curvature (mirrorArcPath) depends on type.
 */
export function mirrorHatchLines(type: MirrorType, curveDepth = 16, count = 7): { x1: number; y1: number; x2: number; y2: number }[] {
  const edgeX = type === 'concave' ? BENCH.poleX - curveDepth : BENCH.poleX + curveDepth;
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = BENCH.axisY - BENCH.apertureHalfHeight + t * (2 * BENCH.apertureHalfHeight);
    // Sample the same quadratic Bezier used for the surface, at this t.
    const x = (1 - t) * (1 - t) * edgeX + 2 * (1 - t) * t * BENCH.poleX + t * t * edgeX;
    lines.push({ x1: x, y1: y, x2: x + 10, y2: y + 6 });
  }
  return lines;
}
