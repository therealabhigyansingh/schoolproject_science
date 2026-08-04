export interface Particle {
  readonly id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  r: number;
  fill: string;
  opacity: number;
  shape: 'circle' | 'square' | 'triangle';
  alive: boolean;
}

export type ParticleShape = Particle['shape'];

export interface SpawnConfig {
  readonly x: number;
  readonly y: number;
  readonly vx?: number;
  readonly vy?: number;
  readonly r: number;
  readonly fill: string;
  readonly opacity?: number;
  readonly shape?: ParticleShape;
  /** Seconds; `Infinity` (the default) for a particle with no natural expiry. */
  readonly lifetime?: number;
}
