import { type LabColor, ensureLightnessSeparation, hexToLab, labToHex, mixLab } from '@sci/core-math';
import {
  ParticleSystem,
  brownianJitter,
  burstAbove,
  confineBox,
  drag,
  fadeOut,
  gravity,
  integrate,
  notTagged,
  onlyWhere,
  settleFloor,
  tagged,
} from '@sci/engine-physics';
import { type Reaction, REACTIONS, SUBSTANCES, Vessel } from '@sci/engine-chemistry';
import { buildAnnotationScene } from '@sci/engine-annotate';
import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { ReactionVesselBenchConfig } from './config.js';
import {
  floorY,
  innerBounds,
  liquidFillPath,
  liquidSurfaceY,
  solidHeapPath,
  solidHeapTopY,
  vesselCentreX,
  vesselMouthY,
  vesselOutlinePath,
} from './geometry.js';

const FILL_FRACTION = 0.55;

/**
 * How the action button is worded, and how the apparatus is described, for
 * each thing a reaction can require. Wording lives here rather than in each
 * catalog entry so that two entries needing heat cannot describe it
 * differently.
 */
const CONDITION_COPY: Record<string, { action: string; applied: string; waiting: string }> = {
  heat: { action: 'Light the burner', applied: 'Heating', waiting: 'Nothing happens until it is heated' },
  light: { action: 'Move it into the sunlight', applied: 'In sunlight', waiting: 'Nothing happens in the dark' },
  electricity: { action: 'Switch on the current', applied: 'Current flowing', waiting: 'Nothing happens until the current is on' },
  catalyst: { action: 'Add the catalyst', applied: 'Catalyst added', waiting: 'Nothing happens without the catalyst' },
};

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
 * Particle tag for anything buoyant — evolved gas and steam — which rises
 * where grains and specks fall.
 */
const BUOYANT = 'buoyant';

/**
 * Above this temperature the mixture is hot enough to show it: bubbles of air
 * driven out of solution rising through the liquid, and steam coming off the
 * top. Below it the reaction is warm but nothing is visibly happening, so the
 * thermometer is the only honest sign — a rise of three degrees does not steam,
 * and pretending it does would be the same overstatement the other way.
 *
 * These bubbles are deliberately unlike the bubbles of an evolved gas. They
 * start in the body of the liquid rather than at the solid, they are pale and
 * small, and they burst at the surface instead of streaming out of the vessel.
 * The distinction matters: bubbling in this template otherwise means a gas
 * *product*, and the neutralisation entry turns on nothing fizzing there. It
 * never gets near this temperature, so nothing does.
 */
const STEAMING_ABOVE_C = 45;

/**
 * How far above `STEAMING_ABOVE_C` counts as fully going. Fifteen degrees,
 * because that is the range the syllabus's exothermic reactions actually live
 * in: slaking quicklime settles at 53 °C and Plaster of Paris a little under
 * that. Normalising over a boiling-point-sized span instead left every one of
 * them at a fifth of the emission rate — technically ordered correctly, and
 * uniformly too sparse to read as anything.
 */
const FULLY_HOT_MARGIN_C = 15;

/** Wisps of steam per second, at that. */
const STEAM_PER_SECOND = 11;

/** And bubbles rising through the liquid. */
const HEAT_BUBBLES_PER_SECOND = 30;

/** Particle tag for those bubbles, which burst at the surface rather than leaving it. */
const HEAT_BUBBLE = 'heat-bubble';

/** Height at which a sample held in tongs sits, in the top of the burner flame. */
const SAMPLE_Y = 150;

/**
 * Where the thermometer stands, and the range its column spans. Hard against
 * the left edge, to keep it and its reading well clear of the vessel — the
 * beaker's wall is at x = 90.
 */
const THERMOMETER = { x: 24, top: 70, bottom: 250, minC: 15, maxC: 105 };

/**
 * Net upward acceleration on a bubble, in scene units per second squared.
 * Comfortably more than the downward `gravity(90)` the grains get, because a
 * bubble is buoyant rather than merely light.
 */
const BUOYANCY = 150;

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
  /** And for steam, and for the bubbles rising through a hot liquid. */
  private steamCarry = 0;
  private heatBubbleCarry = 0;
  /** Seconds left of the lit splint held at the mouth for the pop test. */
  private splintS = 0;
  /** Whether the last pop test found hydrogen there to burn. */
  private popped = false;
  /** Reagent amounts the pre-mix vessel was last built from. */
  private premixSignature = '';

  /** True once the vessel holds no liquid, only a dry solid to be heated. */
  private get isDry(): boolean {
    return this.config.contents === 'solid' || this.inTongs;
  }

  /** True when the sample is held in tongs over a burner rather than in a vessel. */
  private get inTongs(): boolean {
    return this.config.holder === 'tongs';
  }

  /** What the reaction will not go without, if anything. */
  get requiredCondition(): string | null {
    return this.reaction.requires ?? null;
  }

  /** Wording for the button that starts this reaction. */
  get actionLabel(): string {
    if (this.config.actionLabel) return this.config.actionLabel;
    const condition = this.requiredCondition;
    return condition ? (CONDITION_COPY[condition]?.action ?? 'Start the reaction') : 'Mix reagents';
  }

  /** The odour the reaction is identified by, if it has one. */
  get odourNote(): string | null {
    const effect = (this.reaction.effects ?? []).find((e) => e.type === 'odour');
    return effect && effect.type === 'odour' ? effect.note : null;
  }

  /** Where the reacting sample sits: in the tongs, on the heap, or at the liquid surface. */
  private sampleY(): number {
    if (this.inTongs) return SAMPLE_Y;
    return this.config.contents === 'solid'
      ? solidHeapTopY(this.config.vesselKind, 1)
      : liquidSurfaceY(this.config.vesselKind, FILL_FRACTION);
  }

  /** True when this reaction gives off hydrogen, which is what the pop test identifies. */
  get evolvesHydrogen(): boolean {
    return (this.reaction.effects ?? []).some((e) => e.type === 'gasEvolved' && e.substanceId === 'hydrogen');
  }

  /**
   * What is in the vessel right now, named — the hover tooltip for the
   * liquid or the heap. Reads the live composition, so it changes as the
   * reaction converts one thing into another.
   */
  private solidLabel(): string {
    const present = [...this.vessel.contents().entries()]
      .filter(([, amount]) => amount > 0.005)
      .sort((a, b) => b[1] - a[1])
      .map(([id, amount]) => `${SUBSTANCES[id]?.name ?? id} (${amount.toFixed(2)} mol)`);
    if (present.length === 0) return 'The vessel is empty.';
    return `${this.isDry ? 'In the dish' : 'In the vessel'}: ${present.join(', ')}.`;
  }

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
    this.steamCarry = 0;
    this.heatBubbleCarry = 0;
    this.splintS = 0;
    this.popped = false;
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

  /**
   * Emits bubbles continuously while the reaction runs, then stops.
   *
   * From a dry solid these are not bubbles at all — there is no liquid for
   * them to rise through. They leave the heap and drift up out of the mouth of
   * the tube, which is both what happens and what the activity asks you to
   * look at (the brown fumes, the smell).
   */
  private emitGas(substanceId: string, dt: number): void {
    this.gasCarry += this.targetExtentMol * GAS_BUBBLES_PER_MOL_SECOND * dt;
    if (this.gasCarry < 1) return;

    const colour = labToHex(SUBSTANCES[substanceId]?.labColor ?? { l: 96, a: 0, b: 0 });
    const bounds = innerBounds(this.config.vesselKind);
    const from = this.inTongs ? SAMPLE_Y : this.isDry ? solidHeapTopY(this.config.vesselKind, 1) : floorY(this.config.vesselKind);
    while (this.gasCarry >= 1) {
      this.particles.spawn({
        x: this.rng.range(bounds.minX, bounds.maxX),
        y: from - this.rng.range(0, 20),
        vx: this.rng.range(-4, 4),
        vy: -this.rng.range(20, 40),
        r: this.rng.range(1.5, 3),
        fill: colour,
        opacity: 0.75,
        tag: BUOYANT,
        // Long enough to clear the mouth of the tube when there is no liquid
        // holding them back.
        lifetime: this.isDry ? this.rng.range(1.6, 2.6) : this.rng.range(0.8, 1.6),
      });
      this.gasCarry -= 1;
    }
  }

  /**
   * Steam off a mixture that has got hot enough to produce it.
   *
   * This is the visible half of an exothermic reaction. A temperature readout
   * climbing is a number changing, not a demonstration — slaking quicklime,
   * sodium in water and the thermit reaction all visibly steam or smoke, and
   * that is what a class actually sees. Below `STEAMING_ABOVE_C` nothing is
   * emitted, because a reaction that warms by three degrees does not steam and
   * pretending otherwise would be the same overstatement in the other
   * direction.
   */
  private emitSteam(dt: number): void {
    const over = this.vessel.temperatureC - STEAMING_ABOVE_C;
    if (over <= 0) return;
    const heat = Math.min(1, over / FULLY_HOT_MARGIN_C);

    const bounds = innerBounds(this.config.vesselKind);
    const from = this.sampleY();

    this.steamCarry += heat * STEAM_PER_SECOND * dt;
    while (this.steamCarry >= 1) {
      this.particles.spawn({
        x: this.rng.range(bounds.minX, bounds.maxX),
        y: from - this.rng.range(0, 8),
        vx: this.rng.range(-8, 8),
        vy: -this.rng.range(10, 24),
        r: this.rng.range(3, 6.5),
        fill: '#e8eef6',
        opacity: 0.55,
        tag: BUOYANT,
        lifetime: this.rng.range(1.4, 2.4),
      });
      this.steamCarry -= 1;
    }

    // And, where there is a liquid to rise through, bubbles inside it. A dry
    // solid has none: there is nothing for them to be bubbles *in*.
    if (this.isDry) return;
    const floor = floorY(this.config.vesselKind);
    const surface = liquidSurfaceY(this.config.vesselKind, FILL_FRACTION);
    this.heatBubbleCarry += heat * HEAT_BUBBLES_PER_SECOND * dt;
    while (this.heatBubbleCarry >= 1) {
      this.particles.spawn({
        x: this.rng.range(bounds.minX, bounds.maxX),
        // Started through the depth of the liquid rather than all off the
        // floor, so they read as the whole body of it being hot.
        y: this.rng.range(surface + 8, floor),
        vx: this.rng.range(-3, 3),
        vy: -this.rng.range(12, 30),
        r: this.rng.range(1.2, 2.6),
        fill: '#f2f7ff',
        opacity: 0.7,
        tag: HEAT_BUBBLE,
        // A backstop only: `burstAbove` normally ends them at the surface
        // first. This catches one that never gets there.
        lifetime: this.rng.range(1.2, 2),
      });
      this.heatBubbleCarry -= 1;
    }
  }

  /**
   * Hold a lit splint to the mouth of the tube.
   *
   * The squeaky pop is the standard identification for hydrogen, and it is an
   * action a student performs rather than something that happens on its own —
   * so it is a button, and it only does anything while there is hydrogen there
   * to burn.
   */
  popTest(): void {
    if (!this.evolvesHydrogen) return;
    this.splintS = 1.4;
    this.popped = this.reacting;
  }

  /** True for the moment after a successful pop test, for the view to sound. */
  get justPopped(): boolean {
    return this.popped && this.splintS > 1.2;
  }

  protected onStep(dt: number): void {
    if (this.splintS > 0) this.splintS = Math.max(0, this.splintS - dt);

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
    this.emitSteam(dt);

    const kind = this.config.vesselKind;
    const bounds = innerBounds(kind);
    const surfaceY = liquidSurfaceY(kind, FILL_FRACTION);
    const floor = floorY(kind);
    this.particles.step(dt, [
      // Bubbles are lighter than what they are in, so they go up. Everything
      // else — grains of precipitate, specks of dissolving salt — goes down.
      // Applying one gravity to both made a fizzing reaction produce bubbles
      // that climbed a few units and sank again.
      onlyWhere(notTagged(BUOYANT, HEAT_BUBBLE), gravity(90)),
      onlyWhere(tagged(BUOYANT, HEAT_BUBBLE), gravity(-BUOYANCY)),
      brownianJitter(4),
      drag(1.2),
      // A bubble that reaches the bottom has not settled there; it is on its
      // way up.
      onlyWhere(notTagged(BUOYANT, HEAT_BUBBLE), settleFloor(floor, 3)),
      // Bubbles of a hot liquid burst at its surface. Only those: a gas being
      // given off has to get out of the vessel, which is how it is collected
      // and tested.
      onlyWhere(tagged(HEAT_BUBBLE), burstAbove(surfaceY)),
      // Finite-lifetime particles (gas bubbles, dissolving specks) ramp out
      // instead of blinking away on the frame their age passes their lifetime.
      fadeOut(0.45),
      // Fumes off a dry solid leave the tube, so the ceiling is lifted clear
      // of the stage and they fade out in the open air instead of piling up
      // against an invisible lid.
      confineBox({
        // Burning in the open air, the fumes are not in a vessel at all, so
        // they spread across the stage instead of up a narrow tube.
        minX: this.inTongs ? 20 : bounds.minX,
        maxX: this.inTongs ? 300 : bounds.maxX,
        // Anything rising through a liquid stops at the mouth of the vessel,
        // not a short way above the surface. That is where a gas collects and
        // where the splint is held for the pop test, and it gives the steam
        // room to look like a plume instead of a layer under a lid.
        minY: this.isDry ? -60 : vesselMouthY(kind),
        maxY: this.inTongs ? 300 : floor,
      }),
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
    this.steamCarry = 0;
    this.heatBubbleCarry = 0;
    this.splintS = 0;
    this.popped = false;
    this.limitingReagentId = null;
    this.premixSignature = '';
    this.syncPremixVessel();
  }

  /** The standing note under the diagram: what this reaction needs, and what it smells of. */
  get conditionNote(): string | null {
    const parts: string[] = [];
    const condition = this.requiredCondition;
    if (condition) {
      const wording = this.reaction.conditions?.[0] ?? condition;
      parts.push(this.mixed ? `Condition supplied: ${wording}.` : `This reaction needs ${wording} — nothing happens without it.`);
    }
    if (this.odourNote && this.mixed) parts.push(`You would notice ${this.odourNote}.`);
    return parts.length > 0 ? parts.join(' ') : null;
  }

  override describeState(): string {
    const state = this.getState();
    if (!state.mixed) {
      const condition = this.requiredCondition;
      if (condition) return `${this.reaction.name} — not started: this reaction needs ${this.reaction.conditions?.[0] ?? condition}.`;
      return `${this.reaction.name} — reagents not yet mixed.`;
    }
    const limiting = state.limitingReagentId ? (SUBSTANCES[state.limitingReagentId]?.name ?? state.limitingReagentId) : 'neither reagent';
    if (state.reacting) return `Reacting: ${this.reaction.name}, ${(state.reactionProgress * 100).toFixed(0)}% complete.`;
    return `Reaction complete: ${this.reaction.name}, limited by ${limiting}.`;
  }

  /** Caption for the on-diagram label, chosen from the reaction's declared effects. */
  private effectLabel(reacting: boolean): string {
    const effects = this.reaction.effects ?? [];
    if (!this.mixed && this.requiredCondition) return CONDITION_COPY[this.requiredCondition]?.waiting ?? 'Waiting';
    if (effects.some((e) => e.type === 'flame')) return reacting ? 'Burning' : 'Burnt out';
    if (effects.some((e) => e.type === 'indicator')) return reacting ? 'Indicator changing' : 'Neutral — indicator has changed';
    if (effects.some((e) => e.type === 'precipitate')) return reacting ? 'Precipitate forming' : 'Precipitate settled';
    if (effects.some((e) => e.type === 'gasEvolved')) return reacting ? 'Gas evolving' : 'Gas evolved';
    if (effects.some((e) => e.type === 'colourChange')) return reacting ? 'Colour changing' : 'Colour change complete';
    if (effects.some((e) => e.type === 'tempDelta')) return reacting ? 'Temperature rising' : 'Reaction complete';
    return reacting ? 'Reacting' : 'Reaction complete';
  }

  /**
   * The burner or the sunlight the reaction needs, drawn unlit until it is
   * supplied.
   *
   * Showing the apparatus *before* it is turned on is the point: a student
   * sees the crystals sitting in a tube over an unlit burner, nothing
   * happening, and then the flame appear and the colour go. Drawing it only
   * once the reaction starts would lose the causal step.
   */
  private apparatus(): SceneNode[] {
    const condition = this.requiredCondition;
    if (!condition) return [];
    const kind = this.config.vesselKind;
    const centreX = vesselCentreX(kind);
    const on = this.mixed;

    if (condition === 'light') {
      const rays: SceneNode[] = [0, 1, 2, 3].map((i) => ({
        type: 'line',
        id: `sun-ray-${i}`,
        x1: 44 + i * 5,
        y1: 44 + i * 5,
        x2: centreX - 44 + i * 8,
        y2: vesselMouthY(kind) + 26 + i * 10,
        stroke: 'var(--sci-light-ray)',
        strokeWidth: 2,
        opacity: on ? 0.85 : 0.12,
      }));
      return [
        { type: 'circle', id: 'sun-body', cx: 38, cy: 38, r: 18, fill: on ? 'var(--sci-light-ray)' : 'var(--border-default)' },
        ...rays,
      ];
    }

    if (condition === 'catalyst') {
      return [
        {
          type: 'text',
          id: 'catalyst-note',
          x: centreX,
          y: 300,
          text: on ? (this.reaction.conditions?.[0] ?? 'catalyst added') : `needs ${this.reaction.conditions?.[0] ?? 'a catalyst'}`,
          fontSize: 11,
          fill: on ? 'var(--text-secondary)' : 'var(--text-tertiary)',
          textAnchor: 'middle',
        },
      ];
    }

    // A burner. `electricity` gets the same stand, with the label doing the
    // distinguishing — the syllabus reactions needing it are heated too.
    const base = 300;
    const nodes: SceneNode[] = [
      { type: 'rect', id: 'burner-base', x: centreX - 26, y: base - 8, width: 52, height: 8, rx: 2, fill: 'var(--sci-conductor)' },
      { type: 'rect', id: 'burner-stem', x: centreX - 5, y: base - 30, width: 10, height: 22, fill: 'var(--sci-conductor)' },
    ];
    if (on) {
      const tip = floorY(kind) + 6;
      nodes.push(
        {
          type: 'path',
          id: 'burner-flame-outer',
          d: `M ${centreX} ${tip} Q ${centreX - 15} ${(tip + base - 30) / 2} ${centreX} ${base - 30} Q ${centreX + 15} ${(tip + base - 30) / 2} ${centreX} ${tip} Z`,
          fill: 'var(--sci-heat)',
          opacity: 0.75,
        },
        {
          type: 'path',
          id: 'burner-flame-inner',
          d: `M ${centreX} ${tip + 14} Q ${centreX - 7} ${(tip + base - 30) / 2} ${centreX} ${base - 32} Q ${centreX + 7} ${(tip + base - 30) / 2} ${centreX} ${tip + 14} Z`,
          fill: 'var(--sci-light-ray)',
          opacity: 0.9,
        },
      );
    }
    return nodes;
  }

  /**
   * The reaction's own flame, at the sample rather than under it.
   *
   * Magnesium's dazzling white and the thermit reaction's shower of sparks are
   * the observation, not a side effect of being heated, so this is driven by
   * the reaction's `flame` effect and burns only while it is reacting.
   */
  private flame(): SceneNode[] {
    const effect = (this.reaction.effects ?? []).find((e) => e.type === 'flame');
    if (!effect || effect.type !== 'flame' || !this.reacting) return [];
    const kind = this.config.vesselKind;
    const centreX = vesselCentreX(kind);
    const seat = this.sampleY();
    // Brightest in the middle of the burn and fading at both ends, so it reads
    // as catching and then dying down rather than switching on and off.
    const intensity = Math.sin(Math.PI * this.progress) * 0.75 + 0.25;
    return [
      { type: 'circle', id: 'reaction-flame-glow', cx: centreX, cy: seat, r: 46 * intensity, fill: effect.colourHex, opacity: 0.28 * intensity },
      { type: 'circle', id: 'reaction-flame-core', cx: centreX, cy: seat, r: 17 * intensity, fill: effect.colourHex, opacity: 0.95 },
    ];
  }

  /**
   * A thermometer standing in the mixture, whose column tracks the real
   * temperature.
   *
   * Drawn whenever the reaction has a temperature to change, so that an
   * exothermic reaction has something a class can *watch* rather than only a
   * number in a side panel. It is also the only honest way to show a rise of
   * three degrees — too small to steam, too small to see any other way, and
   * still the entire point of the neutralisation entry.
   */
  private thermometer(): SceneNode[] {
    if (!(this.reaction.effects ?? []).some((e) => e.type === 'tempDelta')) return [];
    const { x, top, bottom, minC, maxC } = THERMOMETER;
    const temperature = this.vessel.temperatureC;
    const fraction = Math.max(0, Math.min(1, (temperature - minC) / (maxC - minC)));
    const columnTop = bottom - (bottom - top) * fraction;

    return [
      { type: 'rect', id: 'thermo-stem', x: x - 5, y: top - 6, width: 10, height: bottom - top + 12, rx: 5, fill: 'var(--surface-raised)', stroke: 'var(--border-strong)', strokeWidth: 1.5 },
      {
        type: 'rect',
        id: 'thermo-column',
        x: x - 2.5,
        y: columnTop,
        width: 5,
        height: bottom - columnTop,
        fill: 'var(--sci-heat)',
        label: `Thermometer: ${temperature.toFixed(1)} °C.`,
      },
      {
        type: 'circle',
        id: 'thermo-bulb',
        cx: x,
        cy: bottom + 8,
        r: 9,
        fill: 'var(--sci-heat)',
        stroke: 'var(--border-strong)',
        strokeWidth: 1.5,
        label: `Thermometer: ${temperature.toFixed(1)} °C. It started at 25 °C.`,
      },
      { type: 'text', id: 'thermo-reading', x, y: bottom + 34, text: `${temperature.toFixed(1)}°C`, fontSize: 11, fill: 'var(--text-secondary)', textAnchor: 'middle' },
    ];
  }

  /**
   * The lit splint of the pop test, and the pop itself.
   *
   * Only ever drawn for a reaction that gives off hydrogen, and it only pops
   * while the reaction is actually running — bring the splint to a tube that
   * has finished and nothing happens, which is the honest result and worth
   * discovering.
   */
  private splint(): SceneNode[] {
    if (this.splintS <= 0) return [];
    const kind = this.config.vesselKind;
    const centreX = vesselCentreX(kind);
    const mouthY = vesselMouthY(kind);
    const fade = Math.min(1, this.splintS / 1.4);

    const nodes: SceneNode[] = [
      { type: 'rect', id: 'splint-stick', x: centreX + 16, y: mouthY - 30, width: 44, height: 5, rx: 2, fill: '#a4763c', transform: `rotate(28 ${centreX + 16} ${mouthY - 30})`, label: 'A lit wooden splint, held at the mouth of the tube.' },
      { type: 'circle', id: 'splint-flame', cx: centreX + 14, cy: mouthY - 22, r: 5, fill: 'var(--sci-light-ray)' },
    ];

    if (this.popped) {
      // A short bright burst: the hydrogen at the mouth burning all at once.
      const burst = 10 + (1 - fade) * 34;
      nodes.push(
        { type: 'circle', id: 'pop-burst', cx: centreX, cy: mouthY - 10, r: burst, fill: 'var(--sci-light-ray)', opacity: 0.55 * fade },
        {
          type: 'text',
          id: 'pop-caption',
          x: centreX,
          y: mouthY - 40,
          text: 'squeaky pop!',
          fontSize: 14,
          fontWeight: 700,
          fill: 'var(--sci-heat)',
          textAnchor: 'middle',
          opacity: fade,
          label: 'Hydrogen burns explosively in a small amount of air, making the characteristic squeaky pop. That is the test for hydrogen.',
        },
      );
    } else {
      nodes.push({
        type: 'text',
        id: 'pop-caption',
        x: centreX,
        y: mouthY - 40,
        text: 'no pop — no hydrogen here',
        fontSize: 12,
        fill: 'var(--text-tertiary)',
        textAnchor: 'middle',
        opacity: fade,
      });
    }
    return nodes;
  }

  /**
   * A pair of tongs holding a strip of metal in the flame — Activity 1.1.
   *
   * Drawn instead of a vessel, because there is not one: the ribbon burns in
   * the open air over a burner, and its product leaves as fumes rather than
   * collecting anywhere. The ribbon shortens as it is consumed, which is the
   * only place in this template where the *reagent* visibly runs out.
   */
  private tongs(): SceneNode[] {
    const kind = this.config.vesselKind;
    const centreX = vesselCentreX(kind);
    const y = SAMPLE_Y;
    const remaining = this.mixed ? Math.max(0.12, 1 - this.progress) : 1;
    const halfRibbon = 26 * remaining;

    return [
      // Arms, meeting at a pivot to the left of the sample.
      {
        type: 'path',
        id: 'tongs-upper',
        d: `M 22 ${y - 46} L ${centreX - 96} ${y - 30} L ${centreX - 30} ${y - 6}`,
        stroke: 'var(--sci-conductor)',
        strokeWidth: 6,
        fill: 'none',
        strokeLinecap: 'round',
        label: 'Tongs — the ribbon is held in them, not in the hand: it burns fiercely and the tongs get hot.',
      },
      {
        type: 'path',
        id: 'tongs-lower',
        d: `M 22 ${y - 18} L ${centreX - 96} ${y - 30} L ${centreX - 30} ${y + 6}`,
        stroke: 'var(--sci-conductor)',
        strokeWidth: 6,
        fill: 'none',
        strokeLinecap: 'round',
        label: 'Tongs — the ribbon is held in them, not in the hand: it burns fiercely and the tongs get hot.',
      },
      { type: 'circle', id: 'tongs-pivot', cx: centreX - 96, cy: y - 30, r: 5, fill: 'var(--border-strong)' },
      // The ribbon itself, shortening as it burns away.
      {
        type: 'rect',
        id: 'sample-ribbon',
        x: centreX - 30,
        y: y - 3,
        width: halfRibbon * 2,
        height: 6,
        rx: 2,
        fill: this.vessel.appearance().solidColorHex,
        stroke: 'var(--border-strong)',
        strokeWidth: 1,
        label: 'The magnesium ribbon. Clean it with sandpaper first — the oxide coating on it would otherwise stop it catching.',
      },
    ];
  }

  /** What the vessel holds: a liquid column, or a heap of dry solid. */
  private contents(): SceneNode[] {
    const kind = this.config.vesselKind;
    const appearance = this.vessel.appearance();

    if (this.isDry) {
      return [
        {
          type: 'path',
          id: 'vessel-solid',
          d: solidHeapPath(kind, 1),
          label: this.solidLabel(),
          // The bulk colour, so heating green crystals to red-brown oxide
          // sweeps the heap itself rather than tinting a liquid that is not
          // there.
          fill: appearance.solidColorHex,
        },
      ];
    }

    return [
      { type: 'path', id: 'vessel-liquid', d: liquidFillPath(kind, FILL_FRACTION), fill: this.liquidColourHex(appearance.fillColorHex), label: this.solidLabel() },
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
    ];
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const kind = this.config.vesselKind;
    const surfaceAnchor = { x: vesselCentreX(kind), y: this.sampleY() };

    this.anchors.publishAll({
      liquidSurface: { position: surfaceAnchor },
    });

    // A reaction waiting on a condition has something worth saying too — that
    // nothing is happening, and why.
    const annotations =
      this.mixed || this.requiredCondition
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
      group('apparatus', this.apparatus()),
      group(
        'vessel',
        this.inTongs
          ? this.tongs()
          : [
        ...this.contents(),
        {
          type: 'path',
          id: 'vessel-outline',
          d: vesselOutlinePath(kind),
          stroke: 'var(--border-strong)',
          strokeWidth: 2.5,
          fill: 'none',
          strokeLinecap: 'round',
          label: kind === 'beaker' ? 'A beaker.' : 'A test tube.',
        },
            ],
      ),
      {
        type: 'particle-layer',
        id: 'reaction-particles',
        renderHint: 'svg',
        particles: this.particles.toInstances(),
      },
      group('reaction-flame', this.flame()),
      group('thermometer', this.thermometer()),
      group('pop-test', this.splint()),
      ...annotations,
    ];
  }
}
