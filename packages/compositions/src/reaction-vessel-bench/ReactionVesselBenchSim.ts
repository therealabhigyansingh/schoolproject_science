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
import { type LimitingReagentReport, type Reaction, REACTIONS, ROOM_TEMPERATURE_C, SUBSTANCES, Vessel } from '@sci/engine-chemistry';
import { buildAnnotationScene } from '@sci/engine-annotate';
import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { ReactionVesselBenchConfig, ReagentConfig } from './config.js';
import {
  floorY,
  innerBounds,
  liquidFillPath,
  liquidSurfaceY,
  solidHeapPath,
  solidHeapTopY,
  vesselCentreX,
  vesselGeometry,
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
 * How quickly a mixture comes up to the temperature the burner is holding it
 * at. A couple of seconds of demonstration time, not of real time: a tube of
 * crystals takes a minute or two to reach red heat, and the whole reaction is
 * played back in four seconds.
 */
const BURNER_TIME_CONSTANT_S = 1.5;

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

/**
 * How long a poured reagent takes to go in, and what fraction of that is spent
 * on the stream falling before the level starts to rise.
 *
 * The fall comes first because that is the order it happens in: the water
 * leaves the jug, crosses the gap, and only then is there any more of it in
 * the beaker.
 */
const POUR_DURATION_S = 1.6;
const POUR_FALL_FRACTION = 0.3;

/**
 * How long a dropped solid takes to fall in, and how far above the top of the
 * stage it starts. Quicker than a pour: a lump falls, where a jug takes as long
 * as you tip it for.
 */
const DROP_DURATION_S = 0.65;
const DROP_FROM_ABOVE = 40;

/** A single burst of splash, thrown up where the lump lands. */
const DROP_SPLASH_S = 0.35;

/** Splash droplets per second while the stream is landing. */
const SPLASH_PER_SECOND = 20;

/** Particle tag for those, so they fall and expire rather than settling as a solid. */
const SPLASH = 'splash';

/**
 * Moles of an evolved gas that count as having filled the vessel, and how
 * opaque it gets when it has. Not full opacity: you can still see a tube of
 * brown fumes, and the residue underneath is half the observation.
 */
const GAS_HAZE_FULL_MOL = 1.6;

/**
 * How many blobs the cloud is made of, and how opaque each is at its densest.
 *
 * Well short of solid, because they overlap: three or four deep is what gives
 * the tube its colour, and any one of them on its own should be a wisp.
 */
const GAS_HAZE_BLOBS = 16;
const GAS_HAZE_BLOB_OPACITY = 0.3;

/** How far a gas's colour must be from colourless before it fogs the vessel. */
const GAS_HAZE_THRESHOLD = 18;

/**
 * A fixed scatter in [0, 1) from an index — for laying out something irregular
 * that must nonetheless be the same every run.
 *
 * Deliberately not the sim's `rng`: this is where a puff of gas is drawn, not
 * anything the simulation does, and drawing must not advance a stream the
 * particle system is reading from or two runs of the same reaction would
 * diverge.
 */
function scatter(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** How deep a pool of condensate stands once the reaction has finished, as a fraction of the vessel. */
const CONDENSATE_FILL = 0.15;

/**
 * How much a setting mass swells, as a fraction of its own depth.
 *
 * Exaggerated: gypsum expands well under a percent, which at this size is a
 * fraction of a pixel. The expansion is the reason plaster fills a mould
 * cleanly rather than shrinking away from it, so it has to be visible.
 */
const SETTING_EXPANSION = 0.05;

/** Moles of a molten product that fill the bottom of the vessel. */
const MOLTEN_FULL_MOL = 1.6;

/** Where the glow on a molten pool starts and how many degrees it takes to reach white heat. */
const MOLTEN_GLOW_FROM_C = 60;
const MOLTEN_GLOW_SPAN_C = 120;
const MOLTEN_HOT_HEX = '#ffd08a';

/** Moles of an undissolved solid reagent drawn as a full-sized lump. */
const LUMP_FULL_MOL = 1.5;

/** How long the flash of a pop lasts. */
const POP_BURST_S = 0.9;

/** Spikes around the drawn sun. Even, so the long and short ones alternate all the way round. */
const SUN_SPIKES = 16;

/**
 * How see-through a completely colourless liquid is drawn, and how far from
 * colourless a solution has to be before it is drawn solid.
 *
 * Kept well short of invisible: the colour changes are the point of most of
 * these entries, and a washed-out one is worse than a slightly too solid one.
 */
const CLEAR_LIQUID_OPACITY = 0.52;
const FULLY_COLOURED_DISTANCE = 45;

/** How much more see-through water makes a mixture, and the floor it cannot go below. */
const WATER_THINNING = 0.16;
const MIN_LIQUID_OPACITY = 0.4;

/**
 * Height at which a sample held in tongs sits, and how high the burner flame
 * reaches when there is no vessel standing over it.
 *
 * The two go together: a ribbon has to be held *in* the flame to catch. Sitting
 * the sample where a vessel's floor would be left it a hundred units above a
 * burner flame that stopped short of it, so the ribbon appeared to ignite in
 * mid-air for no reason.
 */
const SAMPLE_Y = 214;
const OPEN_FLAME_TIP_Y = 202;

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
  /** Null until the reagents are actually together — before that there is nothing to be limited. */
  readonly limiting: LimitingReagentReport | null;
  /**
   * Null where there is no mixture to take the temperature of: a ribbon held
   * in tongs is not a vessel, and a number in that box would be a reading of
   * nothing.
   */
  readonly temperatureC: number | null;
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
  private limiting: LimitingReagentReport | null = null;

  /** Grains already spawned per precipitating substance, so we top up rather than re-spawn. */
  private readonly precipitateSpawned = new Map<string, number>();
  /** Fractional carry so a sub-one-bubble-per-frame emission rate still emits. */
  private gasCarry = 0;
  /** The same carry, for dissolving-product specks. */
  private dissolvingCarry = 0;
  /** And for steam, and for the bubbles rising through a hot liquid. */
  private steamCarry = 0;
  private heatBubbleCarry = 0;
  /** Whether the lit splint is being held at the mouth for the pop test. */
  private splintHeld = false;
  /** Seconds since it popped, so the burst can fade. Zero when it has not. */
  private splintS = 0;
  /** Whether the splint has found hydrogen there to burn. */
  private popped = false;
  /** Set for the single step on which it pops. */
  private poppedThisStep = false;
  /** Counts pops, so the view can sound each one without having to catch the step it happened on. */
  private pops = 0;
  /** Reagent amounts the pre-mix vessel was last built from. */
  private premixSignature = '';
  /** Seconds into the pour, while a poured reagent is going in. */
  private pourElapsedS = 0;
  private pouring = false;
  /** How much of the poured reagent has actually reached the vessel. */
  private pouredSoFarMol = 0;
  private splashCarry = 0;
  /** Insoluble solid in the vessel when it was made up, which the heap is drawn against. */
  private initialSolidMol = 0;
  /** Seconds since the sim started, for anything that flickers or drifts. */
  private clockS = 0;

  /** True once the vessel holds no liquid, only a dry solid to be heated. */
  private get isDry(): boolean {
    if (this.inTongs) return true;
    // A dish of powder stops being dry the moment something is poured into it.
    return this.config.contents === 'solid' && this.liquidFraction() <= 0;
  }

  /**
   * The reagent that is not in the vessel until the action button is pressed,
   * and how it gets there.
   *
   * Half of these activities are written as "take this, now add that", and the
   * adding is the moment worth watching. Which reagent arrives is worked out
   * from what the vessel already holds, because it is the same question either
   * way:
   *
   * - a dry powder and a liquid reagent means you **pour** the liquid onto the
   *   powder, never the other way round — slaking quicklime, mixing plaster;
   * - a solution and an undissolved solid reagent means you **drop** the solid
   *   in — the iron filings, the piece of sodium, the zinc granules.
   *
   * Naming `pouredReagentId` overrides the guess. Everything else — two
   * solutions poured together, two powders ground together, a solid heated on
   * its own — has nothing arriving, and starts with everything already there.
   */
  private get addedReagent(): { reagent: ReagentConfig; mode: 'pour' | 'drop' } | null {
    const named = this.config.pouredReagentId;
    if (named) {
      const reagent = this.config.reagents.find((r) => r.substanceId === named);
      return reagent ? { reagent, mode: 'pour' } : null;
    }
    if (this.inTongs) return null;

    if (this.config.contents === 'solid') {
      const liquid = this.config.reagents.find((r) => SUBSTANCES[r.substanceId]?.state === 'liquid');
      return liquid ? { reagent: liquid, mode: 'pour' } : null;
    }
    const solid = this.config.reagents.find((r) => {
      const substance = SUBSTANCES[r.substanceId];
      return substance?.state === 'solid' && substance.soluble === false;
    });
    return solid ? { reagent: solid, mode: 'drop' } : null;
  }

  /** Just the one that is poured, for the rising level and the stream. */
  private get pouredReagent(): ReagentConfig | null {
    const added = this.addedReagent;
    return added?.mode === 'pour' ? added.reagent : null;
  }

  /** How long this entry's reagent takes to arrive: a lump falls faster than a jug empties. */
  private get addDurationS(): number {
    return this.addedReagent?.mode === 'drop' ? DROP_DURATION_S : POUR_DURATION_S;
  }

  /**
   * How far above its resting place a falling lump still is. Accelerating,
   * because it is falling.
   */
  private dropOffset(restY: number): number {
    if (!this.pouring) return 0;
    const t = Math.min(1, this.pourElapsedS / DROP_DURATION_S);
    return -(1 - t * t) * (restY + DROP_FROM_ABOVE);
  }

  /** True while the added reagent is on its way in — the reaction has not started yet. */
  get isAdding(): boolean {
    return this.pouring;
  }

  /**
   * How far through the pour we are: 0 before the action, 1 once it has all
   * gone in. Entries with nothing to pour are always at 1.
   */
  private get pourProgress(): number {
    if (!this.pouredReagent) return 1;
    if (!this.mixed) return 0;
    return this.pouring ? Math.min(1, this.pourElapsedS / POUR_DURATION_S) : 1;
  }

  /** How much of the vessel the liquid fills right now — it rises as the pour goes in. */
  private liquidFraction(): number {
    if (this.config.contents !== 'solid') return FILL_FRACTION;
    if (!this.pouredReagent) return 0; // a dry solid, and nothing coming
    // Nothing arrives until the stream has crossed the gap.
    const risen = Math.max(0, (this.pourProgress - POUR_FALL_FRACTION) / (1 - POUR_FALL_FRACTION));
    return FILL_FRACTION * risen;
  }

  /**
   * How solid the liquid is drawn, which is to say how much colour it has.
   *
   * A colourless solution is something you can see through, and it should look
   * like one: sodium chloride solution drawn at full opacity is a white slab
   * with a beaker outline round it. A deep blue copper sulphate solution is
   * nearly opaque, and should be.
   *
   * Keyed to the colour rather than to how much water is in it, because that is
   * the general form of the same thing — `Vessel` mixes dissolved colours by
   * ratio, so adding water pales the mixture, and paling it is what makes it
   * transparent. It also covers the solutions that are colourless without any
   * water being listed as a reagent, which the water rule could not.
   */
  private liquidOpacity(hex: string): number {
    const lab = hexToLab(hex);
    const colour = Math.min(1, Math.hypot(100 - lab.l, lab.a, lab.b) / FULLY_COLOURED_DISTANCE);
    const fromColour = CLEAR_LIQUID_OPACITY + (1 - CLEAR_LIQUID_OPACITY) * colour;
    // And water thins it further on top of that, whether it was poured in or
    // made by the reaction. Colour alone nearly covers this, since water pales
    // whatever it is mixed with — but a reaction that *produces* water should
    // visibly water its own mixture down, and the pale-mixture route only says
    // so indirectly.
    return Math.max(MIN_LIQUID_OPACITY, fromColour - WATER_THINNING * this.waterFraction());
  }

  /** How much of the liquid in the vessel is water, by amount. */
  private waterFraction(): number {
    let water = 0;
    let total = 0;
    for (const [id, amount] of this.vessel.contents()) {
      const state = SUBSTANCES[id]?.state;
      if (state !== 'liquid' && state !== 'aqueous') continue;
      total += amount;
      if (id === 'water') water += amount;
    }
    return total > 0 ? water / total : 0;
  }


  /** Where the surface of that liquid is. */
  private surfaceY(): number {
    return liquidSurfaceY(this.config.vesselKind, this.liquidFraction());
  }

  /** Insoluble solid sitting in the vessel, in mol — what the heap is made of. */
  private solidMol(): number {
    let total = 0;
    for (const [id, amount] of this.vessel.contents()) {
      if (SUBSTANCES[id]?.soluble === false) total += amount;
    }
    return total;
  }

  /**
   * How big the heap is drawn, against how big it was to begin with.
   *
   * Two things shrink it. It is consumed — heating ferrous sulphate leaves a
   * smaller heap of oxide behind, because most of the mass went off as gas.
   * And it is *wetted*: a heap is dry solid, and powder with water poured over
   * it is no longer a heap but part of the mixture, so it disperses as the
   * level rises. What the plaster becomes is then shown the way anything
   * suspended in a liquid is — as cloudiness and settling grains — rather than
   * as a mound of dry powder sitting under water.
   */
  private heapFraction(): number {
    const wetted = Math.min(1, this.liquidFraction() / FILL_FRACTION);
    if (!this.mixed || this.initialSolidMol <= 0) return 1 - wetted;
    return Math.max(0, Math.min(1, this.solidMol() / this.initialSolidMol)) * (1 - wetted);
  }

  /** True when the sample is held in tongs over a burner rather than in a vessel. */
  private get inTongs(): boolean {
    return this.config.holder === 'tongs';
  }

  /**
   * The hottest this mixture will get — the burner's level plus whatever the
   * reaction itself gives out. Known before it is mixed, which is what lets
   * the bench decide up front whether a thermometer belongs in it at all.
   */
  private get peakTemperatureC(): number {
    const rise = (this.reaction.effects ?? []).reduce((sum, e) => (e.type === 'tempDelta' ? sum + Math.max(0, e.celsius) : sum), 0);
    return Math.max(ROOM_TEMPERATURE_C, this.reaction.runsAtC ?? ROOM_TEMPERATURE_C) + rise;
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
    return this.isDry ? solidHeapTopY(this.config.vesselKind, this.heapFraction()) : this.surfaceY();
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
      // Rounded to whole degrees once it is past what a laboratory thermometer
      // could resolve, rather than claiming a tenth of a degree at red heat.
      format: (v: number | null) => (v === null ? 'Not measured' : Math.abs(v) >= 200 ? `≈${v.toFixed(0)}` : v.toFixed(1)),
      read: (state) => state.temperatureC,
    });
    this.probes.register({
      id: 'limitingReagent',
      label: 'Limiting reagent',
      // "Neither" is a real answer and the commonest one here: most of these
      // activities are written to be mixed in the ratio the equation asks for,
      // and then nothing limits anything. See `Vessel.limitingReagentOf`.
      format: (report: LimitingReagentReport | null) => {
        if (!report) return 'Not yet mixed';
        if (report.kind === 'stoichiometric') return 'Neither — exactly stoichiometric';
        if (report.kind === 'nothingToReact') return 'Nothing to react';
        return SUBSTANCES[report.substanceId]?.name ?? report.substanceId;
      },
      read: (state) => state.limiting,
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
    this.initialSolidMol = this.solidMol();
    this.mixed = true;
    this.elapsedS = 0;
    this.gasCarry = 0;
    this.dissolvingCarry = 0;
    this.steamCarry = 0;
    this.heatBubbleCarry = 0;
    this.splashCarry = 0;
    this.splintS = 0;
    this.popped = false;
    this.particles.clear();
    this.precipitateSpawned.clear();

    // Where a reagent has to be poured in, the reaction waits for it. Nothing
    // can react with something that is still in the jug.
    if (this.addedReagent) {
      this.pouring = true;
      this.pourElapsedS = 0;
      this.pouredSoFarMol = 0;
      this.reacting = false;
      return;
    }
    this.beginReaction();
  }

  /**
   * Works out how far the reaction can go with what is now in the vessel, and
   * starts it. Separate from `mix` because a poured reagent only finishes
   * arriving some time after the button is pressed, and the limiting reagent
   * cannot be known until it has.
   */
  private beginReaction(): void {
    this.targetExtentMol = this.vessel.maxExtentOf(this.reaction);
    this.limiting = this.vessel.limitingReagentOf(this.reaction);
    this.reacting = this.targetExtentMol > 0;
    this.elapsedS = 0;
  }

  /**
   * Adds the poured reagent to the vessel at the rate the stream is drawn
   * going in, so the chemistry and the picture agree about how much is there.
   */
  private advanceAdd(dt: number): void {
    const added = this.addedReagent;
    if (!added) {
      // Nothing on its way in, so there is nothing to wait for. Reaching here
      // would otherwise leave the reaction sitting at 0% for ever, waiting on a
      // reagent that was never coming.
      this.pouring = false;
      this.beginReaction();
      return;
    }
    const { reagent, mode } = added;
    this.pourElapsedS += dt;

    const total = this.params.getAll()[reagent.substanceId] as number;
    if (mode === 'pour') {
      // Track the drawn level rather than the clock: while the stream is still
      // falling, none of it has arrived.
      const arrived = total * (this.liquidFraction() / FILL_FRACTION);
      this.vessel.add(reagent.substanceId, Math.max(0, arrived - this.pouredSoFarMol));
      this.pouredSoFarMol = arrived;
      this.emitSplash(dt);
    }

    if (this.pourElapsedS < this.addDurationS) return;

    this.pouring = false;
    // A lump arrives all at once, when it lands. Whatever is left of a pour
    // goes in with it, so the vessel holds exactly what the slider says.
    this.vessel.add(reagent.substanceId, Math.max(0, total - this.pouredSoFarMol));
    this.pouredSoFarMol = total;
    if (mode === 'drop') this.emitSplash(DROP_SPLASH_S);
    this.beginReaction();
  }

  /** Rebuilds the vessel contents from the reagent sliders, discarding any prior reaction. */
  private rebuildVesselFromParams(): void {
    const values = this.params.getAll();
    this.vessel = new Vessel();
    for (const reagent of this.config.reagents) {
      // A poured reagent is not in the vessel yet — that is the whole point of
      // pouring it — so it goes in over the course of `advancePour`.
      if (reagent.substanceId === this.addedReagent?.reagent.substanceId) continue;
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
    if (!this.mixed || this.pouring) return 0;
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
    const surfaceY = this.surfaceY();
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

  /** True where this reaction hardens into a single mass rather than settling out. */
  private get setsSolid(): boolean {
    return (this.reaction.effects ?? []).some((effect) => effect.type === 'sets');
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
    const surfaceY = this.surfaceY();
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
  /**
   * The burner's contribution to the mixture's temperature.
   *
   * Without this, every reaction run over a flame would report the room
   * temperature it started at — the one temperature it is certainly not at,
   * since being far above room temperature is the whole reason it goes. The
   * level comes from the reaction (`runsAtC`), because it is a property of the
   * chemistry: lead nitrate crackles apart at 470 °C and ferrous sulphate
   * needs red heat, and the burner is simply turned up until it gets there.
   *
   * The flame is drawn from the moment the action is pressed and stays lit, so
   * the heating follows the same rule.
   */
  private driveHeating(dt: number): void {
    const target = this.reaction.runsAtC;
    if (target === undefined || !this.mixed) return;
    this.vessel.approachTemperature(target, dt, BURNER_TIME_CONSTANT_S);
  }

  private emitSteam(dt: number): void {
    // Steam is a liquid boiling off, so it needs a liquid to boil. A dry solid
    // roasting in a tube gives off whatever the reaction makes — brown
    // nitrogen dioxide, the choking oxides of sulphur — and those are emitted
    // as the gases they are, by `emitGas`. Where a decomposition does release
    // water it leaves as vapour and condenses on the cooler glass, which is
    // `condensatePool`'s job. A white plume on top of all that would be
    // inventing a boiling liquid that is not in the tube.
    if (this.isDry) return;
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

    // And bubbles rising through the body of the liquid, which by here is
    // guaranteed to be there.
    const floor = floorY(this.config.vesselKind);
    const surface = this.surfaceY();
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
   * Hold a lit splint to the mouth of the tube, and take it away again.
   *
   * The squeaky pop is the standard identification for hydrogen, and it is an
   * action a student performs rather than something that happens on its own —
   * so it is a control, and it only does anything while there is hydrogen there
   * to burn.
   *
   * The splint *stays* until it is taken away, because that is how the test is
   * done: you hold it there. It also means a class can bring it in before the
   * reaction, watch nothing happen, start the reaction with the splint still in
   * place, and get the pop — which is a better demonstration than the button
   * being a one-shot.
   */
  popTest(): void {
    if (!this.evolvesHydrogen) return;
    this.splintHeld = !this.splintHeld;
    this.splintS = 0;
    this.popped = false;
  }

  /** True while the splint is being held at the mouth. */
  get splintIsHeld(): boolean {
    return this.splintHeld;
  }

  /** True on the step the pop happens. */
  get justPopped(): boolean {
    return this.poppedThisStep;
  }

  /**
   * How many times this tube has popped.
   *
   * A count rather than a flag, because the pop no longer happens on the click
   * that starts it — the splint can be held at a tube that is not reacting yet,
   * and pop when it is. The view watches this for changes instead of trying to
   * catch the one step `justPopped` is true on.
   */
  get popCount(): number {
    return this.pops;
  }

  protected onStep(dt: number): void {
    this.clockS += dt;
    this.poppedThisStep = false;
    if (!this.splintHeld) {
      this.popped = false;
      this.splintS = 0;
    } else {
      // It pops the moment it meets hydrogen — which may be as it is brought
      // in, or later, if the reaction is started while it is already there.
      if (!this.popped && this.reacting) {
        this.popped = true;
        this.poppedThisStep = true;
        this.pops++;
        this.splintS = 0;
      }
      if (this.popped) this.splintS += dt;
    }

    if (!this.mixed) {
      this.syncPremixVessel();
    } else if (this.pouring) {
      this.advanceAdd(dt);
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
    this.driveHeating(dt);
    this.emitSteam(dt);

    const kind = this.config.vesselKind;
    const bounds = innerBounds(kind);
    const surfaceY = this.surfaceY();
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
      onlyWhere(notTagged(BUOYANT, HEAT_BUBBLE, SPLASH), settleFloor(floor, 3)),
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
      // After `integrate`, unlike everything else, because this one tests where
      // a particle has *got to* rather than adding to where it is going. Run
      // before, it sees last frame's position and lets a bubble spend a frame
      // sitting above the surface it should have burst at.
      onlyWhere(tagged(HEAT_BUBBLE), burstAbove(surfaceY)),
    ]);
  }

  protected getState(): VesselBenchState {
    return {
      mixed: this.mixed,
      extentMol: this.vessel.reactedExtentMol,
      reactionProgress: this.progress,
      reacting: this.reacting,
      limiting: this.limiting,
      temperatureC: this.inTongs ? null : this.vessel.temperatureC,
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
    this.splashCarry = 0;
    this.splintHeld = false;
    this.splintS = 0;
    this.popped = false;
    this.poppedThisStep = false;
    this.pops = 0;
    this.pouring = false;
    this.pourElapsedS = 0;
    this.pouredSoFarMol = 0;
    this.initialSolidMol = 0;
    this.clockS = 0;
    this.limiting = null;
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
    if (this.pouring) {
      const added = this.addedReagent;
      const what = added?.reagent.label.toLowerCase() ?? 'reagent';
      return `${this.reaction.name} — ${added?.mode === 'drop' ? 'dropping' : 'pouring'} the ${what} in.`;
    }
    if (state.reacting) return `Reacting: ${this.reaction.name}, ${(state.reactionProgress * 100).toFixed(0)}% complete.`;
    return `Reaction complete: ${this.reaction.name}, ${this.limitDescription(state.limiting)}.`;
  }

  /** How the finished reaction ended: run out of something, or run out of both together. */
  private limitDescription(report: LimitingReagentReport | null): string {
    if (!report) return 'nothing mixed';
    switch (report.kind) {
      // Not a hedge — it is the answer. Mixed in the ratio the equation calls
      // for, both reagents are used up together and there is nothing left of
      // either, so there is no limiting reagent to name.
      case 'stoichiometric':
        return 'with both reagents exactly used up — the mixture was stoichiometric';
      case 'nothingToReact':
        return 'with nothing to react';
      default:
        return `limited by ${SUBSTANCES[report.substanceId]?.name ?? report.substanceId}`;
    }
  }

  /** Caption for the on-diagram label, chosen from the reaction's declared effects. */
  private effectLabel(reacting: boolean): string {
    const effects = this.reaction.effects ?? [];
    if (!this.mixed && this.requiredCondition) return CONDITION_COPY[this.requiredCondition]?.waiting ?? 'Waiting';
    if (this.pouring) {
      const added = this.addedReagent;
      const what = added?.reagent.label.toLowerCase() ?? 'reagent';
      return added?.mode === 'drop' ? `Dropping in the ${what}` : `Pouring in the ${what}`;
    }
    if (effects.some((e) => e.type === 'flame')) return reacting ? 'Burning' : 'Burnt out';
    if (effects.some((e) => e.type === 'indicator')) return reacting ? 'Indicator changing' : 'Neutral — indicator has changed';
    if (effects.some((e) => e.type === 'sets')) return reacting ? 'Setting hard' : 'Set solid';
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
      const sun = { x: 46, y: 46, r: 19 };
      const nodes: SceneNode[] = [];

      // Spikes all the way round, so it reads as the sun rather than as a dot
      // with some lines leaving one side of it.
      for (let i = 0; i < SUN_SPIKES; i++) {
        const angle = (i / SUN_SPIKES) * Math.PI * 2;
        // Alternating lengths, which is what makes a drawn sun look like one.
        const reach = sun.r + (i % 2 === 0 ? 15 : 9);
        nodes.push({
          type: 'line',
          id: `sun-spike-${i}`,
          x1: sun.x + Math.cos(angle) * (sun.r + 3),
          y1: sun.y + Math.sin(angle) * (sun.r + 3),
          x2: sun.x + Math.cos(angle) * reach,
          y2: sun.y + Math.sin(angle) * reach,
          stroke: on ? 'var(--sci-light-ray)' : 'var(--border-default)',
          strokeWidth: 3,
          opacity: on ? 0.95 : 0.35,
        });
      }

      nodes.push(
        // A soft halo, only when it is actually shining.
        { type: 'circle', id: 'sun-halo', cx: sun.x, cy: sun.y, r: sun.r + 16, fill: 'var(--sci-light-ray)', opacity: on ? 0.16 : 0 },
        {
          type: 'circle',
          id: 'sun-body',
          cx: sun.x,
          cy: sun.y,
          r: sun.r,
          fill: on ? 'var(--sci-light-ray)' : 'var(--border-default)',
          stroke: on ? 'var(--sci-heat)' : 'var(--border-strong)',
          strokeWidth: 2,
          label: on ? 'Sunlight. This reaction is driven by light, not heat — it will not go in the dark.' : 'The sun, not yet on the sample. Nothing happens in the dark.',
        },
      );

      // A beam widening from the sun down onto the contents, so it is obvious
      // what the light is falling on.
      const target = this.sampleY();
      nodes.push({
        type: 'path',
        id: 'sun-beam',
        d: `M ${sun.x + 4} ${sun.y + sun.r - 4} L ${sun.x + sun.r + 2} ${sun.y + 6} L ${centreX + 26} ${target} L ${centreX - 30} ${target} Z`,
        fill: 'var(--sci-light-ray)',
        opacity: on ? 0.2 : 0.04,
        label: 'Sunlight falling on the sample.',
      });
      return nodes;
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
      // Up to the vessel's floor where there is one, and up past the sample
      // where there is not.
      const tip = this.inTongs ? OPEN_FLAME_TIP_Y : floorY(kind) + 6;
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
    // Nothing to put one in. A ribbon burning in the open air is not a mixture
    // whose temperature you take, and Activity 1.1 does not ask you to — a
    // thermometer standing beside it would be reading the room.
    if (this.inTongs) return [];
    const { x, top, bottom, minC, maxC } = THERMOMETER;
    const temperature = this.vessel.temperatureC;
    // Nor into anything that would destroy it. A laboratory thermometer stops
    // at about 110 °C; you do not put one in a tube at red heat or in a
    // thermit crucible, you know the temperature from what the reaction is.
    // Drawing a column pinned at the top of the scale would be showing an
    // instrument reading a value it cannot reach. The readout still reports it.
    if (this.peakTemperatureC > maxC) return [];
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
    if (!this.splintHeld) return [];
    const kind = this.config.vesselKind;
    const centreX = vesselCentreX(kind);
    const mouthY = vesselMouthY(kind);

    // A flame is never still. Two frequencies that do not divide into each
    // other keep it from settling into an obvious loop.
    const flicker = 1 + 0.18 * Math.sin(this.clockS * 17) + 0.1 * Math.sin(this.clockS * 6.3);
    const lean = 1.5 * Math.sin(this.clockS * 9.1);
    const tipY = mouthY - 30 - 9 * flicker;
    const flameX = centreX + 14 + lean;

    const nodes: SceneNode[] = [
      {
        type: 'rect',
        id: 'splint-stick',
        x: centreX + 16,
        y: mouthY - 30,
        width: 44,
        height: 5,
        rx: 2,
        fill: '#a4763c',
        transform: `rotate(28 ${centreX + 16} ${mouthY - 30})`,
        label: 'A lit wooden splint, held at the mouth of the tube. Take it away by pressing the button again.',
      },
      // Outer flame and a brighter core, both breathing.
      {
        type: 'path',
        id: 'splint-flame',
        d: `M ${flameX} ${tipY} Q ${flameX - 6 * flicker} ${mouthY - 26} ${centreX + 14} ${mouthY - 19} Q ${flameX + 6 * flicker} ${mouthY - 26} ${flameX} ${tipY} Z`,
        fill: 'var(--sci-heat)',
        opacity: 0.9,
        label: 'The lit splint. Hydrogen burns; carbon dioxide would put it out.',
      },
      {
        type: 'path',
        id: 'splint-flame-core',
        d: `M ${flameX} ${tipY + 5 * flicker} Q ${flameX - 3} ${mouthY - 25} ${centreX + 14} ${mouthY - 20} Q ${flameX + 3} ${mouthY - 25} ${flameX} ${tipY + 5 * flicker} Z`,
        fill: 'var(--sci-light-ray)',
        opacity: 0.95,
      },
    ];

    if (this.popped) {
      // A short bright burst as the hydrogen at the mouth goes up all at once,
      // and then the splint carries on burning where it is.
      const fade = Math.max(0, 1 - this.splintS / POP_BURST_S);
      if (fade > 0) {
        nodes.push({
          type: 'circle',
          id: 'pop-burst',
          cx: centreX,
          cy: mouthY - 10,
          r: 10 + (1 - fade) * 34,
          fill: 'var(--sci-light-ray)',
          opacity: 0.55 * fade,
        });
      }
      nodes.push({
        type: 'text',
        id: 'pop-caption',
        x: centreX,
        y: mouthY - 46,
        text: 'squeaky pop!',
        fontSize: 14,
        fontWeight: 700,
        fill: 'var(--sci-heat)',
        textAnchor: 'middle',
        opacity: Math.max(0.55, fade),
        label: 'Hydrogen burns explosively in a small amount of air, making the characteristic squeaky pop. That is the test for hydrogen.',
      });
    } else {
      nodes.push({
        type: 'text',
        id: 'pop-caption',
        x: centreX,
        y: mouthY - 46,
        text: this.mixed ? 'no pop — no hydrogen here' : 'waiting — nothing coming off yet',
        fontSize: 12,
        fill: 'var(--text-tertiary)',
        textAnchor: 'middle',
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

  /**
   * What the vessel holds: a column of liquid, a heap of dry solid, or — while
   * something is being poured onto a powder — both at once.
   */
  private contents(): SceneNode[] {
    const kind = this.config.vesselKind;
    const appearance = this.vessel.appearance();
    const nodes: SceneNode[] = [];
    const fill = this.liquidFraction();

    if (fill > 0) {
      nodes.push(
        {
          type: 'path',
          id: 'vessel-liquid',
          d: liquidFillPath(kind, fill),
          fill: this.liquidColourHex(appearance.fillColorHex),
          opacity: this.liquidOpacity(this.liquidColourHex(appearance.fillColorHex)),
          label: this.solidLabel(),
        },
        {
          type: 'path',
          id: 'vessel-turbidity',
          d: liquidFillPath(kind, fill),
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
          // Nothing is in suspension in a mixture that sets — the solid *is*
          // the block. Leaving the haze on would hang a fog over the top of it.
          opacity: this.setsSolid ? 0 : appearance.turbidity * 0.55 * (1 - this.settledFraction()),
        },
      );
    }

    // The heap is drawn on top of the liquid, because it is sitting in it: a
    // powder does not vanish the instant water reaches it.
    if (this.config.contents === 'solid') {
      const heap = this.heapFraction();
      if (heap > 0.005) {
        nodes.push({
          type: 'path',
          id: 'vessel-solid',
          d: solidHeapPath(kind, heap),
          label: this.solidLabel(),
          // The bulk colour, so heating green crystals to red-brown oxide
          // sweeps the heap itself rather than tinting a liquid that is not
          // there.
          fill: appearance.solidColorHex,
        });
      }
    }
    return nodes;
  }

  /**
   * The stream of a poured reagent falling into the vessel from off the top of
   * the stage, and the splash where it lands.
   *
   * It falls before the level rises, which is both what happens and what makes
   * the action readable: a class sees the water leave, cross the gap, and
   * arrive, rather than a beaker that fills itself.
   */
  private pourStream(): SceneNode[] {
    const reagent = this.pouredReagent;
    if (!reagent || !this.pouring) return [];

    const kind = this.config.vesselKind;
    const centreX = vesselCentreX(kind);
    const landing = liquidSurfaceY(kind, Math.max(this.liquidFraction(), 0.02));
    // The leading edge of the stream, on its way down.
    const head = Math.min(1, this.pourProgress / POUR_FALL_FRACTION) * landing;
    const colour = labToHex(SUBSTANCES[reagent.substanceId]?.labColor ?? { l: 92, a: -2, b: -6 });

    return [
      {
        type: 'path',
        id: 'pour-stream',
        // Narrowing as it falls, the way a real stream does as it speeds up.
        d: `M ${centreX - 7} 0 L ${centreX + 7} 0 L ${centreX + 3.5} ${head} L ${centreX - 3.5} ${head} Z`,
        fill: colour,
        opacity: 0.9,
        label: `${reagent.label} being poured in.`,
      },
      // A bead at the leading edge, so the eye follows it down.
      { type: 'ellipse', id: 'pour-head', cx: centreX, cy: head, rx: 5, ry: 3.5, fill: colour, opacity: 0.9 },
    ];
  }

  /**
   * How much of a substance the reaction has made so far, in mol.
   *
   * Read off the stoichiometry rather than the vessel, because a gas that has
   * bubbled away and a solid that has been drawn as grains are both still
   * *products of the reaction* — what has been made is a fact about the extent,
   * not about what happens to be left in the beaker.
   */
  private producedMol(substanceId: string): number {
    const species = this.reaction.products.find((p) => p.substanceId === substanceId);
    return species ? this.vessel.reactedExtentMol * species.coefficient : 0;
  }

  /** And how much of it there will be by the time the reaction has finished. */
  private willProduceMol(substanceId: string): number {
    const species = this.reaction.products.find((p) => p.substanceId === substanceId);
    return species ? this.targetExtentMol * species.coefficient : 0;
  }

  /**
   * A coloured gas filling the space above the contents.
   *
   * The observation that identifies several decompositions is not the residue
   * but the fumes: heating lead nitrate gives dense brown nitrogen dioxide, and
   * "brown fumes" is what the textbook asks you to look for. Bubbles alone
   * cannot say that — a handful of small circles crossing the tube reads as
   * *some gas*, not as the tube going brown.
   *
   * Drawn as a drift of overlapping blobs rather than as a block of colour.
   * A rectangle has a hard top edge, and gas does not: it is thickest where it
   * is coming off, thins out as it rises, and is ragged at the top where it is
   * escaping. Overlapping translucent circles give all three for free, since
   * where they pile up is dense and where they run out is not.
   *
   * Opacity is scaled by how far the gas's own colour is from colourless, so
   * this costs nothing for the gases that genuinely cannot be seen.
   */
  private gasHaze(): SceneNode[] {
    if (this.inTongs) return [];
    const kind = this.config.vesselKind;
    const g = vesselGeometry(kind);
    const nodes: SceneNode[] = [];

    for (const effect of this.reaction.effects ?? []) {
      if (effect.type !== 'gasEvolved') continue;
      const substance = SUBSTANCES[effect.substanceId];
      if (!substance) continue;

      // How far the gas's colour is from colourless, in LAB. The threshold is
      // what keeps hydrogen and oxygen from fogging the tube: their entries
      // carry a near-white colour so that a bubble of them can be drawn at all,
      // and a bubble you can just make out is not the same as a tube you cannot
      // see through. Above it, chlorine gives a faint green and nitrogen
      // dioxide a dense brown, which is the order the syllabus cares about.
      const lab = substance.labColor;
      const visibility = Math.max(0, Math.min(1, (Math.hypot(100 - lab.l, lab.a, lab.b) - GAS_HAZE_THRESHOLD) / 40));
      if (visibility <= 0) continue;

      // How thick it gets in the end is set by how much gas the charge will
      // make; how thick it is *now* follows the reaction. Scaling by the gas
      // made so far alone means a generous charge saturates the tube a third of
      // the way in and then sits there, which loses the gradual filling that is
      // the whole observation.
      const ceiling = Math.min(1, this.willProduceMol(effect.substanceId) / GAS_HAZE_FULL_MOL);
      const filled = ceiling * this.progress;
      if (filled <= 0.001) continue;

      const colour = labToHex(lab);
      const source = this.sampleY();
      const mouth = vesselMouthY(kind);
      // The cloud climbs the tube as more gas comes off, rather than being
      // full height and merely getting darker.
      const reach = Math.min(1, this.progress * 1.2);
      const ceilingY = source - (source - mouth + 14) * reach;
      const innerLeft = g.left + g.wallInset;
      const innerWidth = g.right - g.left - g.wallInset * 2;

      for (let i = 0; i < GAS_HAZE_BLOBS; i++) {
        const across = scatter(i * 3 + 1);
        const up = scatter(i * 3 + 2);
        const size = scatter(i * 3 + 3);
        // A slow wander, so the cloud churns instead of sitting still.
        const drift = Math.sin(this.clockS * 0.7 + i * 1.9);
        const y = source - up * (source - ceilingY) + Math.sin(this.clockS * 0.5 + i) * 3;
        // Thickest at the source and thinning towards the top, which is what
        // "dissipating" looks like.
        const thinning = 1 - 0.8 * up * up;

        nodes.push({
          type: 'circle',
          id: `gas-haze-${effect.substanceId}-${i}`,
          cx: innerLeft + innerWidth * (0.12 + across * 0.76) + drift * 4,
          cy: y,
          r: innerWidth * (0.24 + size * 0.2),
          fill: colour,
          opacity: filled * visibility * thinning * GAS_HAZE_BLOB_OPACITY,
          label: `${substance.name} — the gas given off is filling the tube.`,
        });
      }
    }
    return nodes;
  }


  /**
   * A liquid product collecting in the bottom of the vessel.
   *
   * Heating a hydrated salt drives its water of crystallisation off as vapour,
   * which condenses on the cooler glass further up and runs straight back down
   * — so what you actually see, and what tells you the crystals have lost their
   * water, is a pool of it gathering under the heap.
   *
   * Drawn separately from the vessel's liquid rather than by raising its level,
   * because a few drops of condensate must not turn a dry tube into a wet one:
   * the fumes still have to leave by the mouth, and nothing should start
   * bubbling up through a puddle.
   */
  private condensatePool(): SceneNode[] {
    if (!this.isDry || this.inTongs) return [];
    const liquid = this.reaction.products.find((product) => SUBSTANCES[product.substanceId]?.state === 'liquid');
    if (!liquid) return [];

    // Tied to progress, because the water comes off steadily all the way
    // through whatever the stoichiometry happens to make it.
    const filled = this.progress * CONDENSATE_FILL;
    if (filled <= 0.002) return [];

    const substance = SUBSTANCES[liquid.substanceId];
    return [
      {
        type: 'path',
        id: 'condensate-pool',
        d: liquidFillPath(this.config.vesselKind, filled),
        fill: labToHex(substance?.labColor ?? { l: 95, a: -1, b: -4 }),
        opacity: 0.75,
        label: `${substance?.name ?? 'Liquid'} collecting in the bottom — condensed from the vapour driven off the solid.`,
      },
    ];
  }


  /**
   * The mixture setting: hardening through into a single solid mass.
   *
   * Drawn as one block filling the vessel to the level of the paste, going from
   * transparent to opaque as it stiffens — not as grains settling out. Nothing
   * settles when plaster of Paris sets; the water is taken up into the crystal
   * structure and the whole paste goes hard at once, which is why it takes the
   * shape of whatever it was poured into.
   *
   * The top rises a little, because interlocking crystals need slightly more
   * room than the paste did. That expansion is what makes plaster fill a mould
   * cleanly instead of shrinking away from it. It is real but small — well
   * under a percent — so it is drawn several times life size, like every other
   * exaggeration here, by a constant that says so.
   */
  private settingMass(): SceneNode[] {
    const effect = (this.reaction.effects ?? []).find((e) => e.type === 'sets');
    if (!effect || effect.type !== 'sets' || !this.mixed) return [];
    const set = this.progress;
    if (set <= 0.005) return [];

    const kind = this.config.vesselKind;
    const substance = SUBSTANCES[effect.substanceId];
    const grown = this.liquidFraction() * (1 + SETTING_EXPANSION * set);

    return [
      {
        type: 'path',
        id: 'set-mass',
        d: liquidFillPath(kind, Math.min(1, grown)),
        fill: labToHex(substance?.labColor ?? { l: 93, a: 0, b: 2 }),
        opacity: set,
        label:
          set >= 0.999
            ? `Set solid — a single block of ${substance?.name.toLowerCase() ?? 'the product'}. The water has not been left behind; it is part of the crystals now, which is why there is none on top.`
            : `Setting: the paste is stiffening right through into ${substance?.name.toLowerCase() ?? 'the product'}, and swelling very slightly as the crystals interlock.`,
      },
    ];
  }

  /**
   * A pool of molten product collecting in the bottom of the vessel.
   *
   * Glowing rather than merely coloured, and the glow fades as the mixture
   * cools: the thermit reaction is used to weld rails precisely because the
   * iron it makes runs out liquid and then freezes solid, so both halves of
   * that have to be visible.
   */
  private moltenPool(): SceneNode[] {
    const effect = (this.reaction.effects ?? []).find((e) => e.type === 'molten');
    if (!effect || effect.type !== 'molten') return [];
    const amount = this.producedMol(effect.substanceId);
    if (amount <= 0.01) return [];

    const kind = this.config.vesselKind;
    const g = vesselGeometry(kind);
    const substance = SUBSTANCES[effect.substanceId];
    const filled = Math.min(1, amount / MOLTEN_FULL_MOL);
    const base = floorY(kind) + 4;
    const height = 6 + filled * 16;
    const inset = (1 - filled) * 12;

    // White-hot while it is well above melting, cooling back to the metal's own
    // colour as the vessel does.
    const heat = Math.max(0, Math.min(1, (this.vessel.temperatureC - MOLTEN_GLOW_FROM_C) / MOLTEN_GLOW_SPAN_C));
    const colour = labToHex(mixLab(substance?.labColor ?? { l: 55, a: 0, b: 0 }, hexToLab(MOLTEN_HOT_HEX), heat));

    return [
      {
        type: 'ellipse',
        id: 'molten-glow',
        cx: vesselCentreX(kind),
        cy: base - height / 2,
        rx: (g.right - g.left) / 2 - inset + 10,
        ry: height / 2 + 10,
        fill: MOLTEN_HOT_HEX,
        opacity: 0.3 * heat,
      },
      {
        type: 'rect',
        id: 'molten-pool',
        x: g.left + g.wallInset + inset,
        y: base - height,
        width: g.right - g.left - g.wallInset * 2 - inset * 2,
        height,
        rx: 4,
        fill: colour,
        label: `Molten ${substance?.name.toLowerCase() ?? 'metal'}. The reaction gives out enough heat to melt its own product — which is why it is used to weld railway track.`,
      },
    ];
  }

  /**
   * A lump of an undissolved solid reagent sitting in the liquid.
   *
   * Without it, dropping sodium into water is a beaker of water that starts
   * fizzing for no visible reason. Solids that do not dissolve are *there* —
   * the zinc granules, the marble chips, the piece of sodium — and the lump
   * shrinks as it is used up, which is the only sign of the limiting reagent
   * running out that a colourless solution can give.
   */
  private undissolvedReagents(): SceneNode[] {
    if (this.isDry || this.inTongs) return [];
    // A vessel charged with a solid already draws it as a heap; a lump on top
    // of that would be the same reagent drawn twice.
    if (this.config.contents === 'solid') return [];
    const kind = this.config.vesselKind;
    const centreX = vesselCentreX(kind);
    const nodes: SceneNode[] = [];

    const falling = this.pouring ? this.addedReagent : null;
    for (const reagent of this.config.reagents) {
      const substance = SUBSTANCES[reagent.substanceId];
      if (!substance || substance.state !== 'solid' || substance.soluble !== false) continue;

      // While it is still in the air it is not in the vessel yet, so its size
      // has to come from the slider instead of from the contents.
      const isFalling = falling?.mode === 'drop' && falling.reagent.substanceId === reagent.substanceId;
      const amount = isFalling
        ? (this.params.getAll()[reagent.substanceId] as number)
        : (this.vessel.contents().get(reagent.substanceId) ?? 0);
      if (amount <= 0.005) continue;

      const size = 6 + Math.min(1, amount / LUMP_FULL_MOL) * 12;
      // Sodium floats and skitters about on the hydrogen it gives off; zinc and
      // marble sit on the bottom. `Substance.floats` decides which.
      const restY = substance.floats ? this.surfaceY() : floorY(kind) - size / 2;
      const drift = substance.floats && this.reacting ? Math.sin(this.clockS * 6) * 18 : 0;

      nodes.push({
        type: 'ellipse',
        id: `reagent-lump-${reagent.substanceId}`,
        cx: centreX + drift,
        cy: restY + (isFalling ? this.dropOffset(restY) : 0),
        rx: size,
        ry: size * 0.72,
        fill: labToHex(substance.labColor),
        stroke: 'var(--border-strong)',
        strokeWidth: 1,
        label: `${substance.name} — it does not dissolve, so you can watch it being used up.${
          substance.floats ? ' It is less dense than water, so it floats, and the gas it gives off pushes it about.' : ''
        }`,
      });
    }
    return nodes;
  }

  /** Droplets thrown up where the stream lands. */
  private emitSplash(dt: number): void {
    if (this.pourProgress <= POUR_FALL_FRACTION) return; // still on its way down
    this.splashCarry += SPLASH_PER_SECOND * dt;
    if (this.splashCarry < 1) return;

    const kind = this.config.vesselKind;
    const bounds = innerBounds(kind);
    const surface = this.surfaceY();
    const colour = labToHex(SUBSTANCES[this.config.pouredReagentId ?? '']?.labColor ?? { l: 92, a: -2, b: -6 });
    while (this.splashCarry >= 1) {
      this.particles.spawn({
        x: this.rng.range(bounds.minX, bounds.maxX),
        y: surface + this.rng.range(0, 6),
        vx: this.rng.range(-26, 26),
        vy: -this.rng.range(20, 60),
        r: this.rng.range(1, 2.2),
        fill: colour,
        opacity: 0.8,
        tag: SPLASH,
        lifetime: this.rng.range(0.25, 0.5),
      });
      this.splashCarry -= 1;
    }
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
              // Behind the heap, because it gathers underneath it.
              ...this.condensatePool(),
              ...this.contents(),
              ...this.settingMass(),
              ...this.moltenPool(),
              ...this.undissolvedReagents(),
              // Over the contents, because it is the space above them.
              ...this.gasHaze(),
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
      group('pour', this.pourStream()),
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
