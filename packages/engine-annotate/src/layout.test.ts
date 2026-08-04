import { describe, expect, it } from 'vitest';
import { type LabelBox, relaxLabelLayout } from './layout.js';

function overlaps(a: LabelBox, b: LabelBox): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

describe('relaxLabelLayout', () => {
  it('separates two labels that start on top of each other', () => {
    const boxes: LabelBox[] = [
      { id: 'a', x: 100, y: 100, width: 60, height: 20, targetX: 100, targetY: 100 },
      { id: 'b', x: 100, y: 100, width: 60, height: 20, targetX: 100, targetY: 100 },
    ];
    const result = relaxLabelLayout(boxes);
    const a = result.find((b) => b.id === 'a') as LabelBox;
    const b = result.find((b) => b.id === 'b') as LabelBox;
    expect(overlaps(a, b)).toBe(false);
  });

  it('leaves a single, isolated label near its target', () => {
    const boxes: LabelBox[] = [{ id: 'a', x: 0, y: 0, width: 40, height: 20, targetX: 200, targetY: 200 }];
    const [result] = relaxLabelLayout(boxes);
    expect(result).toBeDefined();
    const cx = (result as LabelBox).x + (result as LabelBox).width / 2;
    // Should have sprung toward its target, not stayed at the far-off initial position.
    expect(Math.abs(cx - 200)).toBeLessThan(40);
  });

  it('is deterministic for identical input', () => {
    const boxes: LabelBox[] = [
      { id: 'a', x: 10, y: 10, width: 50, height: 20, targetX: 30, targetY: 30 },
      { id: 'b', x: 15, y: 12, width: 50, height: 20, targetX: 35, targetY: 32 },
      { id: 'c', x: 12, y: 14, width: 50, height: 20, targetX: 32, targetY: 34 },
    ];
    const r1 = relaxLabelLayout(boxes);
    const r2 = relaxLabelLayout(boxes);
    expect(r1).toEqual(r2);
  });

  it('does not mutate the input array', () => {
    const boxes: LabelBox[] = [{ id: 'a', x: 0, y: 0, width: 40, height: 20, targetX: 0, targetY: 0 }];
    const snapshot = JSON.parse(JSON.stringify(boxes));
    relaxLabelLayout(boxes);
    expect(boxes).toEqual(snapshot);
  });
});
