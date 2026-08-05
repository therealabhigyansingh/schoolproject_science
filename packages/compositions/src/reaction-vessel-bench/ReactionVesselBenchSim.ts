import { type LabColor, ensureLightnessSeparation, hexToLab, labToHex, mixLab } from '@sci/core-math';
import { ParticleSystem, brownianJitter, confineBox, drag, fadeOut, gravity, integrate, settleFloor } from '@sci/engine-physics';
import { type Reaction, REACTIONS, SUBSTANCES, Vessel } from '@sci/engine-chemistry';
import { buildAnnotationScene } from '@sci/engine-annotate';
import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { ReactionVesselBenchConfig } from './config.js';
import { floorY, innerBounds, liquidFillPath, liquidSurfaceY, vesselCentreX, vesselOutlinePath } from './geometry.js';

const FILL_FRACTION = 0.55;

/**
 * Default seconds for a mixed reaction to run to completion. Long enough to
 * watch a colour sweep from the back of a classroom, short enough that a
 * teacher isn't standing there waiting for it. Per-entry override:
 * `ReactionVesselBenchConfig.reactionDurationS`.
 */
const DEFAULT_REACTION_DURATION_S = 3;

/** Bubbles emitted per second, per mol of total reaction extent. */
const GAS_BUBBLES_PER_MOL_SECOND = 16;

/**
 * Dissolving-product specks emitted per second, per mol of extent. Lower than
 * the bubble rate: these are meant to read as salt appearing here and there
 * through the solution, not as a snowfall.
 */
const DISSOLVING_SPECKS_PER_MOL_SECOND = 11;

export interface VesselBenchState {
  readonly mixed: boolean;
  /** Extent reacted so far — grows from 0 to `targetExtentMol` while reacting. */
  readonly extentMol: number;
  /** 0 while unmixed, sweeping to 1 as the reaction completes. */
  readonly reactionProgress: number;
  readonly reacting: boolean;
  readonly limitingReagentId: string | null;
  readonly temperatureC: number;
}

function requireReaction(id: string): Reaction {
  const reaction = REACTIONS[id];
  if (!reaction) throw new Error(`Reaction "${id}" missing from the registry`);
  return reaction;
}

function buildSchema(config: ReactionVesselBenchConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {};
  for (const reagent of config.reagents) {
    schema[reagent.substanceId] = {
      kind: 'number',
      label: reagent.label,
      unit: reagent.unit ?? 'mol',
      min: reagent.min,
      max: reagent.max,
      step: reagent.step ?? 0.1,
      default: reagent.default,
    };
  }
  return schema;
}

/** How many precipitate grains a fully-reacted extent is worth. */
function precipitateGrainCount(extentMol: number): number {
  if (extentMol <= 0) return 0;
  return Math.max(6, Math.min(90, Math.round(extentMol * 45)));
}

/**
 * Reaction / vessel bench template (PLAN.md §6.2): one simulation engine
 * covering any reaction in `ReactionRegistry`. A catalog entry is this
 * class plus a `ReactionVesselBenchConfig` naming the reaction and which
 * reagent sliders to expose — see `packages/sims/src/registry.ts`.
 *
 * The reaction is *animated*, not instantaneous: `mix()` only starts it, and
 * each step advances the vessel by a slice of the total extent the limiting
 * reagent allows. Everything visible is derived from the vessel's live
 * composition, so a gradual composition change automatically produces a
 * gradual colour change, a gradual clouding, and a gradual temperature rise —
 * no per-reaction tween code, and nothing to author beyond the reaction data
 * itself. Before mixing, the vessel already holds the reagents at their slider
 * amounts, so the liquid starts at the reagents' own colour and the reaction
 * sweeps away from it, rather than jumping into it from an empty-vessel
 * default. (Note that `Vessel` mixes dissolved colours by *ratio*, so amount
 * alone does not deepen a single reagent's colour — modelling concentration
 * would need a solvent volume the vessel does not currently track.)
 */
export class ReactionVesselBenchSim extends SimulationEngine<ParamSchema, VesselBenchState> {
  readonly config: ReactionVesselBenchConfig;
  private readonly reaction: Reaction;
  private readonly durationS: number;
  private vessel = new Vessel();
  private readonly particles: ParticleSystem;

  private mixed = false;
  private reacting = false;
  private elapsedS = 0;
  private targetExtentMol = 0;
  private limitingReagentId: string | null = null;

  /** Grains already spawned per precipitating substance, so we top up rather than re-spawn. */
  private readonly precipitateSpawned = new Map<string, number>();
  /** Fractional carry so a sub-one-bubble-per-frame emission rate still emits. */
  private gasCarry = 0;
  /** The same carry, for dissolving-product specks. */
  private dissolvingCarry = 0;
  /** Reagent amounts the pre-mix vessel was last built from. */
  private premixSignature = '';

  constructor(config: ReactionVesselBenchConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;
    this.reaction = requireReaction(config.reactionId);
    this.durationS = Math.max(1 / 60, config.reactionDurationS ?? DEFAULT_REACTION_DURATION_S);
    this.particles = new ParticleSystem(this.rng);
    this.syncPremixVessel();

    this.probes.register({
      id: 'temperature',
      label: 'Temperature',
      unit: '°C',
      format: (v: number) => v.toFixed(1),
      read: (state) => state.temperatureC,
    });
    this.probes.register({
      id: 'limitingReagent',
      label: 'Limiting reagent',
      format: (id: string | null) => (id ? (SUBSTANCES[id]?.name ?? id) : 'Not yet mixed'),
      read: (state) => state.limitingReagentId,
    });
    this.probes.register({
      id: 'reactionProgress',
      label: 'Reaction progress',
      unit: '%',
      format: (v: number) => (v * 100).toFixed(0),
      read: (state) => state.reactionProgress,
    });
  }

  /**
   * Discrete user action: pour the current reagent amounts together and start
   * the reaction. It then runs over `durationS` as the sim steps — this call
   * does not itself produce any products.
   */
  mix(): void {
    this.rebuildVesselFromParams();
    this.targetExtentMol = this.vessel.maxExtentOf(this.reaction);
    this.limitingReagentId = this.vessel.limitingReagentOf(this.reaction);
    this.mixed = true;
    this.reacting = this.targetExtentMol > 0;
    this.elapsedS = 0;
    this.gasCarry = 0;
    this.dissolvingCarry = 0;
    this.particles.clear();
    this.precipitateSpawned.clear();
  }

  /** Rebuilds the vessel contents from the reagent sliders, discarding any prior reaction. */
  private rebuildVesselFromParams(): void {
    const values = this.params.getAll();
    this.vessel = new Vessel();
    for (const reagent of this.config.reagents) {
      this.vessel.add(reagent.substanceId, values[reagent.substanceId] as number);
    }
    this.premixSignature = this.reagentSignature();
  }

  private reagentSignature(): string {
    const values = this.params.getAll();
    return this.config.reagents.map((r) => `${r.substanceId}:${values[r.substanceId] as number}`).join('|');
  }

  /**
   * Keeps the un-mixed vessel showing whatever the sliders currently say, so
   * the liquid colour responds live to reagent amounts before anything has
   * reacted. Cheap no-op unless a slider actually moved.
   */
  private syncPremixVessel(): void {
    if (this.reagentSignature() === this.premixSignature) return;
    this.rebuildVesselFromParams();
  }

  private get progress(): number {
    if (!this.mixed) return 0;
    if (this.targetExtentMol <= 0) return 1;
    return Math.min(1, this.vessel.reactedExtentMol / this.targetExtentMol);
  }

  /**
   * Tops the precipitate cloud up to the grain count the extent reacted so far
   * justifies — so grains appear steadily as product forms instead of all
   * landing in the vessel the instant the button is pressed.
   */
  private syncPrecipitate(substanceId: string): void {
    const total = precipitateGrainCount(this.targetExtentMol);
    const wanted = Math.round(total * this.progress);
    let spawned = this.precipitateSpawned.get(substanceId) ?? 0;
    if (spawned >= wanted) return;

    const colour = this.grainColour(SUBSTANCES[substanceId]?.labColor ?? { l: 90, a: 0, b: 0 });
    const bounds = innerBounds(this.config.vesselKind);
    const surfaceY = liquidSurfaceY(this.config.vesselKind, FILL_FRACTION);
    while (spawned < wanted) {
      this.particles.spawn({
        x: this.rng.range(bounds.minX, bounds.maxX),
        y: surfaceY + this.rng.range(0, 6),
        vx: this.rng.range(-6, 6),
        r: this.rng.range(1.6, 3.2),
        fill: colour,
        opacity: 0.92,
      });
      spawned++;
    }
    this.precipitateSpawned.set(substanceId, spawned);
  }

  /**
   * A precipitate colour guaranteed to read against the liquid it forms in.
   *
   * Barium sulfate really is white and really does form in a near-colourless
   * solution, so drawing both at their true colours is accurate and completely
   * invisible. `ensureLightnessSeparation` keeps the hue and shifts only the
   * lightness, which is the same trade a textbook makes when it outlines a
   * white precipitate in grey.
   */
  private grainColour(base: LabColor): string {
    const liquid = hexToLab(this.liquidColourHex(this.vessel.appearance().fillColorHex));
    return labToHex(ensureLightnessSeparation(base, liquid));
  }

  /**
   * The liquid's colour: normally the mixture's own, but an indicator
   * overrides it.
   *
   * Overriding is the point rather than a compromise — you only add an
   * indicator to a reaction whose own colours show nothing, and its colour is
   * then the entire visual. It sweeps with reaction progress rather than
   * switching at the end, so the class watches the pink drain away as the acid
   * goes in, which is what the activity looks like.
   */
  private liquidColourHex(compositionHex: string): string {
    const indicator = (this.reaction.effects ?? []).find((effect) => effect.type === 'indicator');
    if (!indicator || indicator.type !== 'indicator') return compositionHex;
    const t = this.mixed ? this.progress : 0;
    return labToHex(mixLab(hexToLab(indicator.beforeHex), hexToLab(indicator.afterHex), t));
  }

  /** The indicator this reaction is watched through, if any. */
  get indicatorName(): string | null {
    const indicator = (this.reaction.effects ?? []).find((effect) => effect.type === 'indicator');
    return indicator && indicator.type === 'indicator' ? indicator.name : null;
  }

  /**
   * Re-tints every settled and falling grain against the liquid's current
   * colour.
   *
   * Run each step while reacting because the liquid's colour moves as the
   * reaction proceeds: a grain spawned at the start would otherwise keep a
   * contrast offset computed against a colour that has since changed, leaving
   * the earliest and latest grains visibly different shades of one solid.
   */
  private recolourPrecipitate(): void {
    const appearance = this.vessel.appearance();
    if (appearance.turbidity <= 0) return;
    const colour = this.grainColour(hexToLab(appearance.precipitateColorHex));
    for (const particle of this.particles.all()) {
      // Grains only — a gas bubble carries a finite lifetime and its own colour.
      if (!Number.isFinite(particle.lifetime)) particle.fill = colour;
    }
  }

  /**
   * Fraction of the precipitate grains that have come to rest on the floor.
   *
   * Grains are the particles with no natural expiry; gas bubbles carry a
   * finite lifetime and must not be counted, since they rise and vanish.
   */
  private settledFraction(): number {
    const floor = floorY(this.config.vesselKind);
    let grains = 0;
    let settled = 0;
    for (const particle of this.particles.all()) {
      if (Number.isFinite(particle.lifetime)) continue;
      grains++;
      if (particle.y >= floor - 0.5) settled++;
    }
    return grains === 0 ? 0 : settled / grains;
  }

  /**
   * Emits specks of a soluble product, which drift down a short way and
   * dissolve.
   *
   * They carry a lifetime, so they are removed rather than piling up on the
   * floor — that is the whole difference from `syncPrecipitate`, and it is the
   * chemistry: a soluble salt never forms a solid layer. They also spawn
   * through the upper body of the liquid rather than at the surface, so they
   * read as salt appearing *throughout* the solution instead of raining down
   * into it.
   */
  private emitDissolving(substanceId: string, dt: number): void {
    this.dissolvingCarry += this.targetExtentMol * DISSOLVING_SPECKS_PER_MOL_SECOND * dt;
    if (this.dissolvingCarry < 1) return;

    const colour = this.grainColour(SUBSTANCES[substanceId]?.labColor ?? { l: 92, a: 0, b: 0 });
    const bounds = innerBounds(this.config.vesselKind);
    const surfaceY = liquidSurfaceY(this.config.vesselKind, FILL_FRACTION);
    const depth = floorY(this.config.vesselKind) - surfaceY;
    while (this.dissolvingCarry >= 1) {
      this.particles.spawn({
        x: this.rng.range(bounds.minX, bounds.maxX),
        // Upper third of the liquid, and a life short enough that the drift
        // plus fade finishes well clear of the floor. A speck that reached the
        // bottom would be pinned there by `settleFloor` and read as a settled
        // solid — the one impression this effect must not give.
        y: surfaceY + this.rng.range(0.05, 0.32) * depth,
        vx: this.rng.range(-5, 5),
        vy: this.rng.range(0, 6),
        r: this.rng.range(1.1, 2.1),
        fill: colour,
        opacity: 0.85,
        lifetime: this.rng.range(0.6, 1.05),
      });
      this.dissolvingCarry -= 1;
    }
  }

  /** Emits bubbles continuously while the reaction runs, then stops. */
  private emitGas(substanceId: string, dt: number): void {
    this.gasCarry += this.targetExtentMol * GAS_BUBBLES_PER_MOL_SECOND * dt;
    if (this.gasCarry < 1) return;

    const colour = labToHex(SUBSTANCES[substanceId]?.labColor ?? { l: 96, a: 0, b: 0 });
    const bounds = innerBounds(this.config.vesselKind);
    const floor = floorY(this.config.vesselKind);
    while (this.gasCarry >= 1) {
      this.particles.spawn({
        x: this.rng.range(bounds.minX, bounds.maxX),
        y: floor - this.rng.range(0, 20),
        vx: this.rng.range(-4, 4),
        vy: -this.rng.range(20, 40),
        r: this.rng.range(1.5, 3),
        fill: colour,
        opacity: 0.75,
        lifetime: this.rng.range(0.8, 1.6),
      });
      this.gasCarry -= 1;
    }
  }

  protected onStep(dt: number): void {
    if (!this.mixed) {
      this.syncPremixVessel();
    } else if (this.reacting) {
      this.elapsedS += dt;
      if (this.elapsedS >= this.durationS) {
        // Consume whatever is left in one final unbounded step: accumulated
        // floating-point residue must not leave a reaction stuck at 99.9%.
        this.vessel.react(this.reaction);
        this.reacting = false;
      } else {
        this.vessel.react(this.reaction, this.targetExtentMol * (dt / this.durationS));
      }

      for (const effect of this.reaction.effects ?? []) {
        if (effect.type === 'precipitate') this.syncPrecipitate(effect.substanceId);
        if (effect.type === 'gasEvolved') this.emitGas(effect.substanceId, dt);
        if (effect.type === 'dissolvingProduct') this.emitDissolving(effect.substanceId, dt);
      }
      // Re-tint every grain, not just the new ones. The liquid's colour moves
      // as the reaction runs, so a grain spawned at the start would otherwise
      // keep a contrast offset computed against a colour that has since
      // changed — leaving the earliest and latest grains visibly different
      // shades of the same solid.
      this.recolourPrecipitate();
    }

    const bounds = innerBounds(this.config.vesselKind);
    const surfaceY = liquidSurfaceY(this.config.vesselKind, FILL_FRACTION);
    const floor = floorY(this.config.vesselKind);
    this.particles.step(dt, [
      gravity(90),
      brownianJitter(4),
      drag(1.2),
      settleFloor(floor, 3),
      // Finite-lifetime particles (gas bubbles, dissolving specks) ramp out
      // instead of blinking away on the frame their age passes their lifetime.
      fadeOut(0.45),
      confineBox({ minX: bounds.minX, maxX: bounds.maxX, minY: surfaceY - 40, maxY: floor }),
      integrate,
    ]);
  }

  protected getState(): VesselBenchState {
    return {
      mixed: this.mixed,
      extentMol: this.vessel.reactedExtentMol,
      reactionProgress: this.progress,
      reacting: this.reacting,
      limitingReagentId: this.limitingReagentId,
      temperatureC: this.vessel.temperatureC,
    };
  }

  override reset(seed?: number | string): void {
    super.reset(seed);
    this.particles.clear();
    this.precipitateSpawned.clear();
    this.mixed = false;
    this.reacting = false;
    this.elapsedS = 0;
    this.targetExtentMol = 0;
    this.gasCarry = 0;
    this.dissolvingCarry = 0;
    this.limitingReagentId = null;
    this.premixSignature = '';
    this.syncPremixVessel();
  }

  override describeState(): string {
    const state = this.getState();
    if (!state.mixed) return `${this.reaction.name} — reagents not yet mixed.`;
    const limiting = state.limitingReagentId ? (SUBSTANCES[state.limitingReagentId]?.name ?? state.limitingReagentId) : 'neither reagent';
    if (state.reacting) return `Reacting: ${this.reaction.name}, ${(state.reactionProgress * 100).toFixed(0)}% complete.`;
    return `Reaction complete: ${this.reaction.name}, limited by ${limiting}.`;
  }

  /** Caption for the on-diagram label, chosen from the reaction's declared effects. */
  private effectLabel(reacting: boolean): string {
    const effects = this.reaction.effects ?? [];
    if (effects.some((e) => e.type === 'indicator')) return reacting ? 'Indicator changing' : 'Neutral — indicator has changed';
    if (effects.some((e) => e.type === 'precipitate')) return reacting ? 'Precipitate forming' : 'Precipitate settled';
    if (effects.some((e) => e.type === 'gasEvolved')) return reacting ? 'Gas evolving' : 'Gas evolved';
    if (effects.some((e) => e.type === 'colourChange')) return reacting ? 'Colour changing' : 'Colour change complete';
    if (effects.some((e) => e.type === 'tempDelta')) return reacting ? 'Temperature rising' : 'Reaction complete';
    return reacting ? 'Reacting' : 'Reaction complete';
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const appearance = this.vessel.appearance();
    const kind = this.config.vesselKind;
    const surfaceAnchor = { x: vesselCentreX(kind), y: liquidSurfaceY(kind, FILL_FRACTION) };

    this.anchors.publishAll({
      liquidSurface: { position: surfaceAnchor },
    });

    const annotations = this.mixed
      ? buildAnnotationScene(
          {
            labels: [
              {
                id: 'label-reaction-effect',
                anchor: { anchor: 'liquidSurface' },
                text: this.effectLabel(this.reacting),
                variant: 'pill',
                offset: { x: 60, y: -70 },
              },
            ],
          },
          this.anchors.getAll(),
        )
      : [];

    return [
      group('vessel', [
        { type: 'path', id: 'vessel-liquid', d: liquidFillPath(kind, FILL_FRACTION), fill: this.liquidColourHex(appearance.fillColorHex) },
        {
          type: 'path',
          id: 'vessel-turbidity',
          d: liquidFillPath(kind, FILL_FRACTION),
          // The suspended solid's own colour, not a hardcoded white — a copper
          // deposit clouds a solution differently from barium sulfate.
          fill: appearance.precipitateColorHex,
          // Cloudiness is *suspended* solid, so it clears as the grains settle
          // out, exactly as a real vessel does. `Vessel.appearance()` reports
          // how cloudy the liquid would be with everything still in
          // suspension — a chemistry quantity — and the settling is a property
          // of the particle system, which lives here.
          //
          // This is also what makes the precipitate visible at all: the haze
          // is drawn in the precipitate's own colour, so a white solid used to
          // sit under a white fog on a near-colourless liquid.
          opacity: appearance.turbidity * 0.55 * (1 - this.settledFraction()),
        },
        { type: 'path', id: 'vessel-outline', d: vesselOutlinePath(kind), stroke: 'var(--border-strong)', strokeWidth: 2.5, fill: 'none', strokeLinecap: 'round' },
      ]),
      {
        type: 'particle-layer',
        id: 'reaction-particles',
        renderHint: 'svg',
        particles: this.particles.toInstances(),
      },
      ...annotations,
    ];
  }
}
