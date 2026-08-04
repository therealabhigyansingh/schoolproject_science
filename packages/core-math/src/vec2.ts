/**
 * Immutable-by-convention 2D vector helpers. Every function returns a new
 * Vec2 rather than mutating its arguments — simulation code that needs to
 * mutate in a hot loop should do so on plain {x,y} fields directly, not
 * through this module.
 */
export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export const vec2 = (x: number, y: number): Vec2 => ({ x, y });

export const ZERO: Vec2 = vec2(0, 0);

export function add(a: Vec2, b: Vec2): Vec2 {
  return vec2(a.x + b.x, a.y + b.y);
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return vec2(a.x - b.x, a.y - b.y);
}

export function scale(a: Vec2, s: number): Vec2 {
  return vec2(a.x * s, a.y * s);
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

/** z-component of the 3D cross product of two planar vectors. */
export function cross(a: Vec2, b: Vec2): number {
  return a.x * b.y - a.y * b.x;
}

export function length(a: Vec2): number {
  return Math.hypot(a.x, a.y);
}

export function lengthSq(a: Vec2): number {
  return a.x * a.x + a.y * a.y;
}

export function distance(a: Vec2, b: Vec2): number {
  return length(sub(a, b));
}

export function normalize(a: Vec2): Vec2 {
  const len = length(a);
  if (len < 1e-12) return ZERO;
  return scale(a, 1 / len);
}

/** Rotate by `radians`, counter-clockwise in a standard math frame. */
export function rotate(a: Vec2, radians: number): Vec2 {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return vec2(a.x * c - a.y * s, a.x * s + a.y * c);
}

/** Perpendicular vector, rotated +90 degrees. */
export function perp(a: Vec2): Vec2 {
  return vec2(-a.y, a.x);
}

export function lerpVec2(a: Vec2, b: Vec2, t: number): Vec2 {
  return vec2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
}

export function negate(a: Vec2): Vec2 {
  return vec2(-a.x, -a.y);
}

/** Reflect `direction` about a surface with the given unit `normal`. */
export function reflect(direction: Vec2, normal: Vec2): Vec2 {
  const d = dot(direction, normal);
  return sub(direction, scale(normal, 2 * d));
}

export function angleOf(a: Vec2): number {
  return Math.atan2(a.y, a.x);
}

export function fromAngle(radians: number, len = 1): Vec2 {
  return vec2(Math.cos(radians) * len, Math.sin(radians) * len);
}

export function equalsApprox(a: Vec2, b: Vec2, epsilon = 1e-9): boolean {
  return Math.abs(a.x - b.x) <= epsilon && Math.abs(a.y - b.y) <= epsilon;
}
