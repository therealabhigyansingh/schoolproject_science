import { type Vec2 } from '@sci/core-math';
import type { Anchor } from '@sci/kernel';
import type { PointRef } from './types.js';

/**
 * Resolves a `PointRef` against a live anchor snapshot. Returns `null` if it
 * names an anchor that doesn't exist this frame — callers should skip
 * rendering that arrow/label rather than throw, since anchors can
 * legitimately come and go (e.g. a part hidden by a cutaway toggle).
 */
export function resolvePoint(ref: PointRef, anchors: ReadonlyMap<string, Anchor>): Vec2 | null {
  if ('point' in ref) return ref.point;
  const anchor = anchors.get(ref.anchor);
  return anchor ? anchor.position : null;
}
