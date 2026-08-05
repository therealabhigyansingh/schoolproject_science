import {
  type CircuitSolution,
  type LoopLayout,
  type Network,
  type WireSegment,
  layoutLoop,
  solveCircuit,
} from '@sci/engine-physics';
import { type ParamSchema, type ParticleInstance, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { CircuitBoardConfig, CircuitQuantity, FlowMode } from './config.js';
import { cellSymbol, componentSymbol } from './symbols.js';

export const CIRCUIT_STAGE = { viewBoxWidth: 460, viewBoxHeight: 336 };

const FRAME = { x: 50, y: 40, width: 360, height: 190 };
const NETWORK_HEIGHT = 120;

/** Charge carrier spacing along a wire, and how fast an amp pushes them. */
const DOT_SPACING = 24;
const PX_PER_SECOND_PER_AMP = 45;
const MAX_DOT_SPEED = 170;

/** Perpendicular separation of the two streams when both are shown, so they don't overlap. */
const LANE_OFFSET = 4.5;

/** Baseline for the carrier key under the circuit. */
const LEGEND_Y = 306;

/** Param key namespaces, kept distinct so a component id can never collide with `emf`. */
const RESISTANCE_KEY = (componentId: string) => `r:${componentId}`;
const SWITCH_KEY = (componentId: string) => `sw:${componentId}`;

export interface CircuitBoardState {
  readonly totalCurrentA: number;
  readonly totalResistanceOhms: number;
  readonly terminalVoltageV: number;
  readonly shortCircuit: boolean;
}

function buildSchema(config: CircuitBoardConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {
    emf: {
      kind: 'number',
      label: config.emf.label ?? 'Cell voltage',
      unit: 'V',
      min: config.emf.min,
      max: config.emf.max,
      step: config.emf.step ?? 0.5,
      default: config.emf.default,
    },
  };
  for (const adjustable of config.adjustable ?? []) {
    schema[RESISTANCE_KEY(adjustable.componentId)] = {
      kind: 'number',
      label: adjustable.label,
      unit: 'Ω',
      min: adjustable.min,
      max: adjustable.max,
      step: adjustable.step ?? 0.5,
      default: adjustable.default ?? adjustable.min,
    };
  }
  for (const toggle of config.toggles ?? []) {
    schema[SWITCH_KEY(toggle.componentId)] = {
      kind: 'boolean',
      label: toggle.label,
      default: toggle.default ?? true,
    };
  }
  if (config.showChargeFlow !== false) {
    schema.flow = {
      kind: 'select',
      label: 'Show moving charges',
      options: [
        { value: 'both', label: 'Electrons and current' },
        { value: 'electron', label: 'Electrons only' },
        { value: 'conventional', label: 'Conventional current only' },
      ],
      default: config.defaultFlowMode ?? 'both',
      description: 'Electrons drift the opposite way to conventional current.',
    };
  }
  return schema;
}

/**
 * Rebuilds the network with the current parameter values folded in.
 *
 * The config's `network` stays the immutable declaration of the *topology*;
 * this produces the per-frame instance of it. Doing it this way rather than
 * mutating means a config object can be safely shared between sims and the
 * solver stays a pure function of its input.
 */
function applyParams(network: Network, values: Record<string, unknown>): Network {
  if (network.kind === 'component') {
    const ohmsOverride = values[RESISTANCE_KEY(network.id)];
    const closedOverride = values[SWITCH_KEY(network.id)];
    if (typeof ohmsOverride !== 'number' && typeof closedOverride !== 'boolean') return network;
    return {
      ...network,
      component: {
        ...network.component,
        ...(typeof ohmsOverride === 'number' ? { ohms: ohmsOverride } : {}),
        ...(typeof closedOverride === 'boolean' ? { closed: closedOverride } : {}),
      },
    };
  }
  const children = network.children.map((child) => applyParams(child, values));
  return { ...network, children };
}

function quantityOf(solution: CircuitSolution, nodeId: string, quantity: CircuitQuantity): number {
  const element = solution.elements.get(nodeId);
  if (!element) return 0;
  switch (quantity) {
    case 'current':
      return element.currentA;
    case 'voltage':
      return element.voltageV;
    case 'power':
      return element.powerW;
    case 'resistance':
      return element.resistanceOhms;
  }
}

function unitFor(quantity: CircuitQuantity): string {
  return quantity === 'current' ? 'A' : quantity === 'voltage' ? 'V' : quantity === 'power' ? 'W' : 'Ω';
}

/**
 * Circuit board template (PLAN.md §6.3): one simulation engine covering every
 * series/parallel network in Ch 11. A catalog entry is a `Network` plus this
 * config — no per-circuit rendering, solving or control code.
 *
 * Current is *animated* as charge dots travelling the wires at a speed set by
 * the local current. That is the whole reason series and parallel look
 * different at a glance here: in series every dot moves at one speed, while in
 * parallel the low-resistance branch visibly runs faster than the high one.
 */
export class CircuitBoardSim extends SimulationEngine<ParamSchema, CircuitBoardState> {
  readonly config: CircuitBoardConfig;
  private solution: CircuitSolution;
  private layout: LoopLayout;
  /** Distance travelled by the dot train on each carrier, in px. */
  private readonly phase = new Map<string, number>();

  constructor(config: CircuitBoardConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;
    this.layout = layoutLoop(config.network, FRAME, NETWORK_HEIGHT);
    this.solution = this.solve();

    this.probes.register({
      id: 'current',
      label: 'Current',
      unit: 'A',
      format: (v: number) => (Number.isFinite(v) ? v.toFixed(3) : '∞'),
      read: (state) => state.totalCurrentA,
    });
    this.probes.register({
      id: 'resistance',
      label: 'Total resistance',
      unit: 'Ω',
      format: (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '∞'),
      read: (state) => state.totalResistanceOhms,
    });
    this.probes.register({
      id: 'terminalVoltage',
      label: 'Terminal voltage',
      unit: 'V',
      format: (v: number) => v.toFixed(2),
      read: (state) => state.terminalVoltageV,
    });

    for (const readout of config.readouts ?? []) {
      const quantity = readout.quantity;
      const nodeId = readout.nodeId;
      this.probes.register({
        id: `${nodeId}:${quantity}`,
        label: readout.label,
        unit: unitFor(quantity),
        format: (v: number) => (Number.isFinite(v) ? v.toFixed(quantity === 'current' ? 3 : 2) : '∞'),
        read: () => quantityOf(this.solution, nodeId, quantity),
      });
    }
  }

  private solve(): CircuitSolution {
    const values = this.params.getAll() as Record<string, unknown>;
    const network = applyParams(this.config.network, values);
    // Re-laying out every solve keeps the schematic honest when a switch
    // symbol changes shape; the layout is pure geometry and costs nothing.
    this.layout = layoutLoop(network, FRAME, NETWORK_HEIGHT);
    return solveCircuit(network, values.emf as number, this.config.internalResistanceOhms);
  }

  private allWires(): readonly WireSegment[] {
    return [...this.layout.network.wires, ...this.layout.returnWires];
  }

  /** Speed of the dot train on a wire, from the current its carrier holds. */
  private speedOf(carrierId: string): number {
    const current = this.solution.elements.get(carrierId)?.currentA ?? this.solution.totalCurrentA;
    if (!Number.isFinite(current)) return MAX_DOT_SPEED;
    return Math.min(MAX_DOT_SPEED, Math.abs(current) * PX_PER_SECOND_PER_AMP);
  }

  protected onStep(dt: number): void {
    this.solution = this.solve();
    for (const wire of this.allWires()) {
      const advanced = (this.phase.get(wire.carrierId) ?? 0) + this.speedOf(wire.carrierId) * dt;
      // Wrap rather than grow without bound: the dot train is periodic, so
      // only the remainder matters, and an unbounded float would eventually
      // lose the precision the animation needs.
      this.phase.set(wire.carrierId, advanced % DOT_SPACING);
    }
  }

  protected getState(): CircuitBoardState {
    return {
      totalCurrentA: this.solution.totalCurrentA,
      totalResistanceOhms: this.solution.totalResistanceOhms,
      terminalVoltageV: this.solution.terminalVoltageV,
      shortCircuit: this.solution.shortCircuit,
    };
  }

  override reset(seed?: number | string): void {
    super.reset(seed);
    this.phase.clear();
    this.solution = this.solve();
  }

  override describeState(): string {
    const state = this.getState();
    if (state.shortCircuit) return `${this.config.title}: short circuit — no resistance to limit the current.`;
    if (state.totalCurrentA === 0) return `${this.config.title}: circuit open, no current flowing.`;
    return `${this.config.title}: ${state.totalCurrentA.toFixed(3)} A through ${state.totalResistanceOhms.toFixed(2)} ohm at ${state.terminalVoltageV.toFixed(2)} V.`;
  }

  /**
   * The moving charge carriers on every wire.
   *
   * Electrons travel **against** the wire's declared direction, because the
   * layout orients each wire along the conventional current and electrons are
   * negative — in a metal the electrons are what actually move, and they drift
   * from the negative terminal round to the positive one, opposite to the
   * current arrow (NCERT §11.1). Showing both streams passing each other is
   * the point of the default `both` mode.
   *
   * The two are told apart by **shape as well as colour** — round electrons,
   * arrowhead current — because tokens.css forbids encoding meaning by hue
   * alone inside a `--sci-*` context.
   */
  private chargeCarriers(): ParticleInstance[] {
    if (this.config.showChargeFlow === false) return [];
    const mode = (this.params.getAll().flow as FlowMode | undefined) ?? 'both';
    const showElectrons = mode !== 'conventional';
    const showCurrent = mode !== 'electron';
    const lane = mode === 'both' ? LANE_OFFSET : 0;

    const carriers: ParticleInstance[] = [];
    for (const wire of this.allWires()) {
      const dx = wire.to.x - wire.from.x;
      const dy = wire.to.y - wire.from.y;
      const length = Math.hypot(dx, dy);
      if (length < 1) continue;
      const ux = dx / length;
      const uy = dy / length;
      // Perpendicular, to separate the two streams into their own lanes.
      const px = -uy;
      const py = ux;
      const moving = this.speedOf(wire.carrierId) > 0.01;
      // The triangle points "up" (towards -y) unrotated, which is -90 degrees,
      // so aim it along the wire by rotating to the wire's angle plus 90.
      const arrowRotation = (Math.atan2(uy, ux) * 180) / Math.PI + 90;
      // Still-visible-but-dim when nothing flows, so an open circuit reads as
      // "charges present but stationary" rather than as empty wires.
      const opacity = moving ? 0.95 : 0.22;

      for (let s = this.phase.get(wire.carrierId) ?? 0; s < length; s += DOT_SPACING) {
        if (showCurrent) {
          carriers.push({
            x: wire.from.x + ux * s - px * lane,
            y: wire.from.y + uy * s - py * lane,
            r: 4,
            fill: 'var(--sci-positive-charge)',
            shape: 'triangle',
            rotation: arrowRotation,
            opacity,
          });
        }
        if (showElectrons) {
          // Measured back from the far end, so advancing phase walks these
          // the other way along the same wire.
          const back = length - s;
          carriers.push({
            x: wire.from.x + ux * back + px * lane,
            y: wire.from.y + uy * back + py * lane,
            r: 3.4,
            fill: 'var(--sci-negative-charge)',
            shape: 'circle',
            opacity,
          });
        }
      }
    }
    return carriers;
  }

  /** A key for the two carrier symbols, so a class knows what the dots are. */
  private legend(): SceneNode[] {
    if (this.config.showChargeFlow === false) return [];
    const mode = (this.params.getAll().flow as FlowMode | undefined) ?? 'both';
    const nodes: SceneNode[] = [];
    let x = FRAME.x;

    if (mode !== 'conventional') {
      nodes.push(
        { type: 'circle', id: 'legend-electron-dot', cx: x + 7, cy: LEGEND_Y - 4, r: 7, fill: 'var(--sci-negative-charge)' },
        { type: 'text', id: 'legend-electron-sign', x: x + 7, y: LEGEND_Y, text: '−', fontSize: 12, fontWeight: 700, fill: '#ffffff', textAnchor: 'middle' },
        {
          type: 'text',
          id: 'legend-electron-label',
          x: x + 20,
          y: LEGEND_Y,
          text: 'electrons (what actually moves)',
          fontSize: 11.5,
          fill: 'var(--text-secondary)',
          textAnchor: 'start',
        },
      );
      x += 210;
    }

    if (mode !== 'electron') {
      nodes.push(
        {
          type: 'polygon',
          id: 'legend-current-arrow',
          points: [
            [x + 8, LEGEND_Y - 11],
            [x + 14, LEGEND_Y - 1],
            [x + 2, LEGEND_Y - 1],
          ],
          fill: 'var(--sci-positive-charge)',
          transform: `rotate(90 ${x + 8} ${LEGEND_Y - 5})`,
        },
        {
          type: 'text',
          id: 'legend-current-label',
          x: x + 22,
          y: LEGEND_Y,
          text: 'conventional current',
          fontSize: 11.5,
          fill: 'var(--text-secondary)',
          textAnchor: 'start',
        },
      );
    }

    return nodes;
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const wires: SceneNode[] = this.allWires().map((wire) => ({
      type: 'line',
      id: `wire-${wire.id}`,
      x1: wire.from.x,
      y1: wire.from.y,
      x2: wire.to.x,
      y2: wire.to.y,
      stroke: 'var(--sci-circuit-wire)',
      strokeWidth: 2,
    }));

    const symbols: SceneNode[] = this.layout.network.components.flatMap((placed) =>
      componentSymbol(placed, this.solution.elements.get(placed.id)),
    );

    this.anchors.publishAll(
      Object.fromEntries(this.layout.network.components.map((placed) => [placed.id, { position: placed.centre }])),
    );

    return [
      group('circuit-wires', wires),
      {
        type: 'particle-layer',
        id: 'charge-flow',
        renderHint: 'svg',
        particles: this.chargeCarriers(),
      },
      group('circuit-symbols', symbols),
      group('circuit-cell', cellSymbol(this.layout.cellCentre, this.params.getAll().emf as number)),
      group('circuit-legend', this.legend()),
    ];
  }
}
