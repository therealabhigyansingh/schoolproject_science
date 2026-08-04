import { labToHex } from '@sci/core-math';
import { buildAnnotationScene } from '@sci/engine-annotate';
import { ParticleSystem, brownianJitter, confineBox, drag, gravity, integrate, settleFloor } from '@sci/engine-physics';
import { type Reaction, REACTIONS, SUBSTANCES, Vessel } from '@sci/engine-chemistry';
import { type SceneNode, SimulationEngine, group } from '@sci/kernel';
import { BEAKER, beakerOutlinePath, liquidFillPath } from './geometry.js';
import { doubleDisplacementParams } from './params.js';

function requireReaction(id: string): Reaction {
  const reaction = REACTIONS[id];
  if (!reaction) throw new Error(`Reaction "${id}" missing from the registry`);
  return reaction;
}

const REACTION = requireReaction('doubleDisplacementBariumSulfate');

const PRECIPITATE_COLOR = labToHex(SUBSTANCES.bariumSulfate?.labColor ?? { l: 95, a: 0, b: 0 });
const LIQUID_TOP_Y = BEAKER.top + (BEAKER.bottom - BEAKER.top) * 0.45; // matches the fixed 0.55 fill fraction below
const FLOOR_Y = BEAKER.bottom - BEAKER.wallInset - 6;
const PARTICLE_BEHAVIOURS = [gravity(90), brownianJitter(4), drag(1.2), settleFloor(FLOOR_Y, 3), confineBox({
  minX: BEAKER.left + BEAKER.wallInset + 4,
  maxX: BEAKER.right - BEAKER.wallInset - 4,
  minY: LIQUID_TOP_Y,
  maxY: FLOOR_Y,
}), integrate];

export interface VesselSimState {
  readonly extentMol: number;
  readonly precipitateMol: number;
  readonly precipitateMassG: number;
  readonly limitingReagent: 'sodiumSulfate' | 'bariumChloride' | 'none';
  readonly mixed: boolean;
}

/**
 * C-09 (docs/SIMULATION-INVENTORY.md): double displacement precipitation.
 * Unlike P-02 (which re-solves a closed-form formula every frame), this sim
 * has genuine time-dependent physics — once mixed, precipitate grains fall
 * and settle under the shared `particles` subsystem, stepped every fixed
 * tick. This pairing (one static/solver sim, one time-stepped/particle sim)
 * is deliberately Phase 0's two pilots, to stress the kernel loop and the
 * particle subsystem from two different angles before content depends on
 * either (PLAN.md §10).
 */
export class DoubleDisplacementSim extends SimulationEngine<typeof doubleDisplacementParams, VesselSimState> {
  private vessel = new Vessel();
  private readonly particles: ParticleSystem;
  private lastExtentMol = 0;
  private mixed = false;

  constructor(seed: number | string = 'c09-double-displacement') {
    super({ schema: doubleDisplacementParams, seed });
    this.particles = new ParticleSystem(this.rng);

    this.probes.register({
      id: 'precipitateMassG',
      label: 'Precipitate formed',
      unit: 'g',
      format: (v: number) => v.toFixed(2),
      read: (state) => state.precipitateMassG,
    });
    this.probes.register({
      id: 'limitingReagent',
      label: 'Limiting reagent',
      format: (v: string) => (v === 'none' ? 'Not yet mixed' : (SUBSTANCES[v]?.name ?? v)),
      read: (state) => state.limitingReagent,
    });
  }

  /** Discrete user action (not a slider param): pour the current amounts together and react them. */
  mix(): void {
    this.vessel = new Vessel();
    const values = this.params.getAll();
    this.vessel.add('sodiumSulfate', values.sodiumSulfateAmount);
    this.vessel.add('bariumChloride', values.bariumChlorideAmount);

    const { extentMol } = this.vessel.react(REACTION);
    this.lastExtentMol = extentMol;
    this.mixed = true;

    const count = Math.max(6, Math.min(90, Math.round(extentMol * 45)));
    const innerLeft = BEAKER.left + BEAKER.wallInset + 6;
    const innerRight = BEAKER.right - BEAKER.wallInset - 6;
    for (let i = 0; i < count; i++) {
      this.particles.spawn({
        x: this.rng.range(innerLeft, innerRight),
        y: LIQUID_TOP_Y + this.rng.range(0, 6),
        vx: this.rng.range(-6, 6),
        vy: 0,
        r: this.rng.range(1.6, 3.2),
        fill: PRECIPITATE_COLOR,
        opacity: 0.92,
      });
    }
  }

  protected onStep(dt: number): void {
    this.particles.step(dt, PARTICLE_BEHAVIOURS);
  }

  protected getState(): VesselSimState {
    const values = this.params.getAll();
    const limitingReagent: VesselSimState['limitingReagent'] = !this.mixed
      ? 'none'
      : values.sodiumSulfateAmount <= values.bariumChlorideAmount
        ? 'sodiumSulfate'
        : 'bariumChloride';
    const precipitateMol = this.mixed ? this.lastExtentMol : 0;
    const molarMass = SUBSTANCES.bariumSulfate?.molarMassGPerMol ?? 0;
    return {
      extentMol: this.lastExtentMol,
      precipitateMol,
      precipitateMassG: precipitateMol * molarMass,
      limitingReagent,
      mixed: this.mixed,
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
    if (!state.mixed) return 'Sodium sulfate and barium chloride solutions, not yet mixed.';
    return `Mixed: ${state.precipitateMassG.toFixed(2)} g of white barium sulfate precipitate formed, limited by ${
      SUBSTANCES[state.limitingReagent]?.name ?? state.limitingReagent
    }.`;
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const appearance = this.vessel.appearance();
    const fillFraction = 0.55;

    const liquidSurfaceAnchor = { x: (BEAKER.left + BEAKER.right) / 2, y: LIQUID_TOP_Y };
    this.anchors.publishAll({
      liquidSurface: { position: liquidSurfaceAnchor },
    });

    const cloudyOverlayOpacity = appearance.turbidity * 0.55;

    const annotations = this.mixed
      ? buildAnnotationScene(
          {
            labels: [
              {
                id: 'label-precipitate',
                anchor: { anchor: 'liquidSurface' },
                text: 'White BaSO₄ precipitate settling',
                variant: 'pill',
                offset: { x: 60, y: -70 },
              },
            ],
          },
          this.anchors.getAll(),
        )
      : [];

    return [
      group('beaker', [
        {
          type: 'path',
          id: 'beaker-liquid',
          d: liquidFillPath(fillFraction),
          fill: appearance.fillColorHex,
        },
        {
          type: 'path',
          id: 'beaker-turbidity',
          d: liquidFillPath(fillFraction),
          fill: '#ffffff',
          opacity: cloudyOverlayOpacity,
        },
        {
          type: 'path',
          id: 'beaker-outline',
          d: beakerOutlinePath(),
          stroke: 'var(--border-strong)',
          strokeWidth: 2.5,
          fill: 'none',
          strokeLinecap: 'round',
        },
      ]),
      {
        type: 'particle-layer',
        id: 'precipitate-particles',
        renderHint: 'svg',
        particles: this.particles.toInstances(),
      },
      ...annotations,
    ];
  }
}
