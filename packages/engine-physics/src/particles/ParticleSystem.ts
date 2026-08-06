import type { Prng } from '@sci/core-math';
import type { ParticleInstance } from '@sci/kernel';
import type { Behaviour } from './behaviours.js';
import type { Particle, SpawnConfig } from './types.js';

/**
 * The generalised particle subsystem (PLAN.md §5.1): one implementation,
 * configured per simulation via which `Behaviour`s it composes and how
 * particles are spawned — never subclassed per "kind" of particle. Backing
 * storage here is a plain array of small objects rather than a Float32Array
 * SoA layout: at the particle counts these Phase 0/1 simulations need
 * (tens to low hundreds), object-array iteration is nowhere near the
 * per-frame budget in PLAN.md §9. The identified scale-up path, if/when a
 * simulation needs thousands of particles (e.g. a dense gas cloud), is a
 * typed-array-backed variant behind the same `toInstances()` contract —
 * not a rewrite of the behaviour model.
 */
export class ParticleSystem {
  private particles: Particle[] = [];
  private nextId = 1;
  private readonly rng: Prng;

  constructor(rng: Prng) {
    this.rng = rng;
  }

  spawn(config: SpawnConfig): Particle {
    const particle: Particle = {
      id: this.nextId++,
      x: config.x,
      y: config.y,
      vx: config.vx ?? 0,
      vy: config.vy ?? 0,
      age: 0,
      lifetime: config.lifetime ?? Number.POSITIVE_INFINITY,
      r: config.r,
      fill: config.fill,
      opacity: config.opacity ?? 1,
      baseOpacity: config.opacity ?? 1,
      shape: config.shape ?? 'circle',
      tag: config.tag ?? '',
      alive: true,
    };
    this.particles.push(particle);
    return particle;
  }

  /** Advances every live particle by `dt`, running `behaviours` in order, then removes anything past its lifetime. */
  step(dt: number, behaviours: readonly Behaviour[]): void {
    for (const particle of this.particles) {
      if (!particle.alive) continue;
      particle.age += dt;
      if (particle.age >= particle.lifetime) {
        particle.alive = false;
        continue;
      }
      for (const behaviour of behaviours) {
        behaviour.apply(particle, dt, this.rng);
      }
    }
    if (this.particles.some((p) => !p.alive)) {
      this.particles = this.particles.filter((p) => p.alive);
    }
  }

  get count(): number {
    return this.particles.length;
  }

  clear(): void {
    this.particles = [];
  }

  all(): readonly Particle[] {
    return this.particles;
  }

  /** Snapshot for the kernel scene graph's `particle-layer` node — see PLAN.md §4.5. */
  toInstances(): ParticleInstance[] {
    return this.particles.map((p) => ({
      x: p.x,
      y: p.y,
      r: p.r,
      fill: p.fill,
      opacity: p.opacity,
      shape: p.shape,
    }));
  }
}
