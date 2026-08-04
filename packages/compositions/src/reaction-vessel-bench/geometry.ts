import type { VesselKind } from './config.js';

export const STAGE = {
  viewBoxWidth: 320,
  viewBoxHeight: 320,
};

interface VesselGeometry {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly wallInset: number;
}

const BEAKER: VesselGeometry = { left: 90, right: 230, top: 90, bottom: 260, wallInset: 4 };
const TEST_TUBE: VesselGeometry = { left: 130, right: 190, top: 60, bottom: 260, wallInset: 4 };

export function vesselGeometry(kind: VesselKind): VesselGeometry {
  return kind === 'beaker' ? BEAKER : TEST_TUBE;
}

export function vesselOutlinePath(kind: VesselKind): string {
  const g = vesselGeometry(kind);
  if (kind === 'test-tube') {
    const radius = (g.right - g.left) / 2;
    return `M ${g.left} ${g.top} L ${g.left} ${g.bottom - radius} A ${radius} ${radius} 0 0 0 ${g.right} ${g.bottom - radius} L ${g.right} ${g.top}`;
  }
  return `M ${g.left} ${g.top} L ${g.left} ${g.bottom} L ${g.right} ${g.bottom} L ${g.right} ${g.top}`;
}

export function liquidFillPath(kind: VesselKind, fillFraction: number): string {
  const g = vesselGeometry(kind);
  const innerLeft = g.left + g.wallInset;
  const innerRight = g.right - g.wallInset;
  const innerBottom = g.bottom - g.wallInset;
  const liquidTop = innerBottom - (innerBottom - g.top) * Math.max(0, Math.min(1, fillFraction));

  if (kind === 'test-tube') {
    const radius = (innerRight - innerLeft) / 2;
    return `M ${innerLeft} ${liquidTop} L ${innerLeft} ${innerBottom - radius} A ${radius} ${radius} 0 0 0 ${innerRight} ${innerBottom - radius} L ${innerRight} ${liquidTop} Z`;
  }
  return `M ${innerLeft} ${innerBottom} L ${innerLeft} ${liquidTop} L ${innerRight} ${liquidTop} L ${innerRight} ${innerBottom} Z`;
}

export function liquidSurfaceY(kind: VesselKind, fillFraction: number): number {
  const g = vesselGeometry(kind);
  const innerBottom = g.bottom - g.wallInset;
  return innerBottom - (innerBottom - g.top) * Math.max(0, Math.min(1, fillFraction));
}

export function floorY(kind: VesselKind): number {
  const g = vesselGeometry(kind);
  return g.bottom - g.wallInset - 6;
}

export function innerBounds(kind: VesselKind): { minX: number; maxX: number } {
  const g = vesselGeometry(kind);
  return { minX: g.left + g.wallInset + 6, maxX: g.right - g.wallInset - 6 };
}

export function vesselCentreX(kind: VesselKind): number {
  const g = vesselGeometry(kind);
  return (g.left + g.right) / 2;
}
