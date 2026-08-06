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

/** Top of the vessel's mouth — where gas from a dry solid escapes to. */
export function vesselMouthY(kind: VesselKind): number {
  return vesselGeometry(kind).top;
}

/** How tall a heap of solid stands in the vessel, at full charge. */
const HEAP_HEIGHT = 44;

/**
 * A heap of dry solid resting in the bottom of the vessel, as a mounded shape
 * rather than a flat layer.
 *
 * Several NCERT activities heat a solid with no liquid present at all —
 * ferrous sulphate crystals, lead nitrate, blue vitriol — and drawing those as
 * a liquid fill would say the wrong thing about what is in the tube.
 */
export function solidHeapPath(kind: VesselKind, fraction: number): string {
  const g = vesselGeometry(kind);
  const left = g.left + g.wallInset;
  const right = g.right - g.wallInset;
  const base = floorY(kind) + 4;
  const height = HEAP_HEIGHT * Math.max(0, Math.min(1, fraction));
  const centre = (left + right) / 2;
  return `M ${left} ${base} Q ${centre} ${base - height * 2} ${right} ${base} Z`;
}

/** Top of that heap, for anchoring labels and spawning bubbles. */
export function solidHeapTopY(kind: VesselKind, fraction: number): number {
  return floorY(kind) + 4 - HEAP_HEIGHT * Math.max(0, Math.min(1, fraction));
}
