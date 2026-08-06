import type { Prng } from '@sci/core-math';
import type { Particle } from './types.js';

/**
 * A composable per-particle force/constraint, applied in the order the
 * simulation lists them (PLAN.md §5.1). This is deliberately the entire
 * extension point for the particle subsystem — new particle-driven
 * simulations should compose new behaviours from this vocabulary (or add a
 * new small behaviour here) rather than hand-rolling their own stepping
 * loop. Gas molecules, bubbles, precipitate grains, drifting electrons and
 * blood cells are all "gravity/buoyancy/drag/brownian/confine composed
 * differently," not separate particle systems.
 */
export interface Behaviour {
  readonly name: string;
  apply(particle: Particle, dt: number, rng: Prng): void;
}

/** Constant downward (or, negative, upward) acceleration. Scene-unit y increases downward, matching SVG. */
export function gravity(acceleration: number): Behaviour {
  return {
    name: 'gravity',
    apply(p, dt) {
      p.vy += acceleration * dt;
    },
  };
}

/** Linear velocity damping — models both fluid drag and "settling" friction once combined with a floor. */
export function drag(coefficient: number): Behaviour {
  return {
    name: 'drag',
    apply(p, dt) {
      const factor = Math.max(0, 1 - coefficient * dt);
      p.vx *= factor;
      p.vy *= factor;
    },
  };
}

/** Small seeded random acceleration — the visible jitter of suspension/Brownian motion, deterministic per the sim's PRNG stream. */
export function brownianJitter(strength: number): Behaviour {
  return {
    name: 'brownianJitter',
    apply(p, dt, rng) {
      p.vx += rng.gaussian(0, strength) * dt;
      p.vy += rng.gaussian(0, strength) * dt;
    },
  };
}

/** Clamps a particle inside an axis-aligned box, zeroing outward velocity on contact (no bounce). */
export function confineBox(bounds: { minX: number; maxX: number; minY: number; maxY: number }): Behaviour {
  return {
    name: 'confineBox',
    apply(p) {
      if (p.x < bounds.minX) {
        p.x = bounds.minX;
        p.vx = Math.max(0, p.vx);
      } else if (p.x > bounds.maxX) {
        p.x = bounds.maxX;
        p.vx = Math.min(0, p.vx);
      }
      if (p.y < bounds.minY) {
        p.y = bounds.minY;
        p.vy = Math.max(0, p.vy);
      } else if (p.y > bounds.maxY) {
        p.y = bounds.maxY;
        p.vy = Math.min(0, p.vy);
      }
    },
  };
}

/**
 * Settles a particle onto a horizontal floor: on contact, kills vertical
 * velocity and heavily damps horizontal velocity, so particles pile up
 * instead of sliding indefinitely — the precipitate-grains-settling look
 * (C-09) is `gravity + settleFloor`, nothing bespoke.
 */
export function settleFloor(floorY: number, contactDamping = 0.85): Behaviour {
  return {
    name: 'settleFloor',
    apply(p, dt) {
      if (p.y >= floorY) {
        p.y = floorY;
        p.vy = 0;
        const factor = Math.max(0, 1 - contactDamping * dt * 60);
        p.vx *= factor;
      }
    },
  };
}

/**
 * Restricts a behaviour to the particles a predicate selects.
 *
 * Every behaviour otherwise applies to every particle, which is right until
 * one vessel holds two kinds that must move opposite ways: a precipitate
 * settling to the bottom while gas bubbles rise through it. Without this,
 * `gravity` pulls the bubbles down as hard as the grains, and a fizzing
 * reaction produces bubbles that climb a few units and sink again.
 *
 * Filtering keeps that a composition — `onlyWhere(isBubble, gravity(-260))`
 * beside `onlyWhere(isGrain, gravity(90))` — rather than a second particle
 * system or a per-kind branch inside the stepping loop.
 */
export function onlyWhere(predicate: (particle: Particle) => boolean, behaviour: Behaviour): Behaviour {
  return {
    name: `${behaviour.name}(filtered)`,
    apply(p, dt, rng) {
      if (predicate(p)) behaviour.apply(p, dt, rng);
    },
  };
}

/**
 * Selects particles spawned with any of the given tags.
 *
 * Variadic because one force often applies to several kinds at once — steam,
 * evolved gas and the bubbles of a hot liquid all rise, and they are separate
 * tags only because they end their lives differently.
 */
export function tagged(...tags: readonly string[]): (particle: Particle) => boolean {
  return (particle) => tags.includes(particle.tag);
}

/** Selects particles spawned with none of the given tags. */
export function notTagged(...tags: readonly string[]): (particle: Particle) => boolean {
  return (particle) => !tags.includes(particle.tag);
}

/**
 * Ends a rising particle's life the moment it reaches `y`.
 *
 * A bubble does not leave the liquid — it reaches the surface and bursts, which
 * is instantaneous, so there is nothing to fade. Without this a rising bubble
 * either sails on out of the vessel or piles up against whatever ceiling is
 * confining it, and both read as gas escaping rather than as a bubble popping.
 */
export function burstAbove(y: number): Behaviour {
  return {
    name: 'burstAbove',
    apply(p) {
      if (p.y <= y) p.alive = false;
    },
  };
}

/** Integrates position from the (already behaviour-modified) velocity. Always run this LAST in a behaviour list. */
export const integrate: Behaviour = {
  name: 'integrate',
  apply(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  },
};

/**
 * Ramps opacity to zero over the last `fraction` of a particle's life, so a
 * finite-lifetime particle dissolves out of view instead of blinking out of
 * existence on the frame its age passes its lifetime.
 *
 * Particles with an infinite lifetime — settling precipitate grains, say — are
 * left alone: they have no "last fraction" to fade over, and they are supposed
 * to stay.
 */
export function fadeOut(fraction = 0.4): Behaviour {
  const span = Math.min(1, Math.max(1e-6, fraction));
  return {
    name: 'fadeOut',
    apply(p) {
      if (!Number.isFinite(p.lifetime) || p.lifetime <= 0) return;
      const remaining = 1 - p.age / p.lifetime;
      p.opacity = remaining >= span ? p.baseOpacity : p.baseOpacity * Math.max(0, remaining / span);
    },
  };
}
