export const BEAKER = {
  viewBoxWidth: 320,
  viewBoxHeight: 320,
  left: 90,
  right: 230,
  top: 90,
  bottom: 260,
  wallInset: 4,
};

/** A simple schematic beaker outline: open top, straight walls, flat bottom. */
export function beakerOutlinePath(): string {
  const { left, right, top, bottom } = BEAKER;
  return `M ${left} ${top} L ${left} ${bottom} L ${right} ${bottom} L ${right} ${top}`;
}

export function liquidFillPath(fillFraction: number): string {
  const { left, right, top, bottom, wallInset } = BEAKER;
  const innerLeft = left + wallInset;
  const innerRight = right - wallInset;
  const innerBottom = bottom - wallInset;
  const liquidTop = innerBottom - (innerBottom - top) * Math.max(0, Math.min(1, fillFraction));
  return `M ${innerLeft} ${innerBottom} L ${innerLeft} ${liquidTop} L ${innerRight} ${liquidTop} L ${innerRight} ${innerBottom} Z`;
}
