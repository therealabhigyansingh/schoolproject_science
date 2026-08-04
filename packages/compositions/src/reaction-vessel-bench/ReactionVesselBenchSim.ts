import { labToHex } from '@sci/core-math';
import { ParticleSystem, brownianJitter, confineBox, drag, gravity, integrate, settleFloor } from '@sci/engine-physics';
import { type Reaction, REACTIONS, SUBSTANCES, Vessel } from '@sci/engine-chemistry';
import { buildAnnotationScene } from '@sci/engine-annotate';
import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { ReactionVesselBenchConfig } from './config.js';
import { floorY, innerBounds, liquidFillPath, liquidSurfaceY, vesselCentreX, vesselOutlinePath } from './geometry.js';

const FILL_FRACTION = 0.55;

export interface VesselBenchState {
  readonly mixed: boolean;
  readonly extentMol: number;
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

/**
 * Reaction / vessel bench template (PLAN.md §6.2): one simulation engine
 * covering any reaction in `ReactionRegistry`. A catalog entry is this
 * class plus a `ReactionVesselBenchConfig` naming the reaction and which
 * reagent sliders to expose — see `packages/sims/src/c09-double-displacement`
 * for the config that reproduces the original Phase 0 pilot.
 */
export class ReactionVesselBenchSim extends SimulationEngine<ParamSchema, VesselBenchState> {
  readonly config: ReactionVesselBenchConfig;
  private readonly reaction: Reaction;
  private vessel = new Vessel();
  private readonly particles: ParticleSystem;
  private lastExtentMol = 0;
  private mixed = false;

  constructor(config: ReactionVesselBenchConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;
    this.reaction = requireReaction(config.reactionId);
    this.particles = new ParticleSystem(this.rng);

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
  }

  /** Discrete user action: pour the current reagent amounts together and react them. */
  mix(): void {
    this.vessel = new Vessel();
    const values = this.params.getAll();
    for (const reagent of this.config.reagents) {
      this.vessel.add(reagent.substanceId, values[reagent.substanceId] as number);
    }

    const { extentMol } = this.vessel.react(this.reaction);
    this.lastExtentMol = extentMol;
    this.mixed = true;
    this.particles.clear();

    for (const effect of this.reaction.effects ?? []) {
      if (effect.type === 'precipitate') this.spawnPrecipitate(effect.substanceId, extentMol);
      if (effect.type === 'gasEvolved') this.spawnGasBubbles(effect.substanceId, extentMol);
    }
  }

  private spawnPrecipitate(substanceId: string, extentMol: number): void {
    const colour = labToHex(SUBSTANCES[substanceId]?.labColor ?? { l: 90, a: 0, b: 0 });
    const bounds = innerBounds(this.config.vesselKind);
    const surfaceY = liquidSurfaceY(this.config.vesselKind, FILL_FRACTION);
    const count = Math.max(6, Math.min(90, Math.round(extentMol * 45)));
    for (let i = 0; i < count; i++) {
      this.particles.spawn({
        x: this.rng.range(bounds.minX, bounds.maxX),
        y: surfaceY + this.rng.range(0, 6),
        vx: this.rng.range(-6, 6),
        r: this.rng.range(1.6, 3.2),
        fill: colour,
        opacity: 0.92,
      });
    }
  }

  private spawnGasBubbles(substanceId: string, extentMol: number): void {
    const colour = labToHex(SUBSTANCES[substanceId]?.labColor ?? { l: 96, a: 0, b: 0 });
    const bounds = innerBounds(this.config.vesselKind);
    const floor = floorY(this.config.vesselKind);
    const count = Math.max(4, Math.min(40, Math.round(extentMol * 20)));
    for (let i = 0; i < count; i++) {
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
    }
  }

  protected onStep(dt: number): void {
    const bounds = innerBounds(this.config.vesselKind);
    const surfaceY = liquidSurfaceY(this.config.vesselKind, FILL_FRACTION);
    const floor = floorY(this.config.vesselKind);
    this.particles.step(dt, [
      gravity(90),
      brownianJitter(4),
      drag(1.2),
      settleFloor(floor, 3),
      confineBox({ minX: bounds.minX, maxX: bounds.maxX, minY: surfaceY - 40, maxY: floor }),
      integrate,
    ]);
  }

  protected getState(): VesselBenchState {
    const limitingReagentId = this.mixed
      ? this.config.reagents.reduce<{ id: string; ratio: number } | null>((min, reagent) => {
          const species = this.reaction.reactants.find((r) => r.substanceId === reagent.substanceId);
          if (!species) return min;
          const values = this.params.getAll();
          const ratio = (values[reagent.substanceId] as number) / species.coefficient;
          return !min || ratio < min.ratio ? { id: reagent.substanceId, ratio } : min;
        }, null)?.id ?? null
      : null;

    return {
      mixed: this.mixed,
      extentMol: this.lastExtentMol,
      limitingReagentId,
      temperatureC: this.vessel.temperatureC,
    };
  }

  override reset(seed?: number | string): void {
    super.reset(seed);
    this.vessel = new Vessel();
    this.particles.clear();
    this.lastExtentMol = 0;
    this.mixed = false;
  }

  override describeState(): string {
    const state = this.getState();
    if (!state.mixed) return `${this.reaction.name} — reagents not yet mixed.`;
    const limiting = state.limitingReagentId ? (SUBSTANCES[state.limitingReagentId]?.name ?? state.limitingReagentId) : 'neither reagent';
    return `Mixed: ${this.reaction.name}, limited by ${limiting}.`;
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const appearance = this.vessel.appearance();
    const kind = this.config.vesselKind;
    const surfaceAnchor = { x: vesselCentreX(kind), y: liquidSurfaceY(kind, FILL_FRACTION) };

    this.anchors.publishAll({
      liquidSurface: { position: surfaceAnchor },
    });

    const hasPrecipitateEffect = (this.reaction.effects ?? []).some((e) => e.type === 'precipitate');
    const hasGasEffect = (this.reaction.effects ?? []).some((e) => e.type === 'gasEvolved');
    const labelText = hasPrecipitateEffect ? 'Precipitate settling' : hasGasEffect ? 'Gas evolving' : 'Reaction complete';

    const annotations = this.mixed
      ? buildAnnotationScene(
          {
            labels: [
              {
                id: 'label-reaction-effect',
                anchor: { anchor: 'liquidSurface' },
                text: labelText,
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
        { type: 'path', id: 'vessel-liquid', d: liquidFillPath(kind, FILL_FRACTION), fill: appearance.fillColorHex },
        { type: 'path', id: 'vessel-turbidity', d: liquidFillPath(kind, FILL_FRACTION), fill: '#ffffff', opacity: appearance.turbidity * 0.55 },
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
