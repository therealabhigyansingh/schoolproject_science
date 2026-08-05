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

/** Carriers are never packed tighter than this, however short a wire is. */
const MIN_DOT_SPACING = 8.5;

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

  /**
   * The routes carriers travel, as distinct from the wires that get drawn.
   *
   * A component is drawn as two short leads with the symbol between them, but
   * charge does not stop at a resistor — it flows through it. Animating the
   * two leads separately leaves a symbol-width hole in the train at every
   * component (about two carriers' worth), which reads as the flow breaking
   * up. Joining each component's leads into one continuous segment closes
   * those holes and lets carriers cross the symbol, which is both what really
   * happens and what other circuit simulators show.
   *
   * It also removes a source of clumping: two adjacent trains that abut
   * exactly always end up roughly one spacing apart across the join, whereas
   * two separated by a gap can leave carriers a few pixels either side of it.
   */
  private flowSegments(): readonly WireSegment[] {
    const byId = new Map(this.allWires().map((wire) => [wire.id, wire]));
    const segments: WireSegment[] = [];
    const consumed = new Set<string>();

    for (const placed of this.layout.network.components) {
      const leadIn = byId.get(`${placed.id}-lead-in`);
      const leadOut = byId.get(`${placed.id}-lead-out`);
      if (!leadIn || !leadOut) continue;
      consumed.add(leadIn.id).add(leadOut.id);
      segments.push({ id: `${placed.id}-flow`, carrierId: placed.id, role: 'lead', from: leadIn.from, to: leadOut.to });
    }

    for (const wire of this.allWires()) {
      // Junction rails are drawn but never animated — see WireSegment.role.
      // Leaving them out also removes the only remaining source of clumping:
      // a rail's train and a branch's train met at the junction with
      // independent phases and could land carriers a fraction of a pixel
      // apart, which drew as one smeared blob.
      if (wire.role === 'rail') continue;
      if (!consumed.has(wire.id)) segments.push(wire);
    }
    return segments;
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
    for (const wire of this.flowSegments()) {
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

      // A FIXED number of carriers per wire, spaced to divide its length
      // exactly. This is what stops them flashing in and out at corners.
      //
      // Walking `s` from a phase offset until it passes the end instead makes
      // the count ceil((length - phase) / spacing), which drops by one and
      // jumps back as the phase sweeps a full spacing — so a carrier pops into
      // existence at every wire's start and pops out at its end, most visibly
      // at junctions where two wires meet. It also re-indexes the particle
      // list, and the renderer keys particles by index, so every carrier after
      // the one that vanished shuffles to a different position in the same
      // frame.
      //
      // With the count fixed and the spacing set to length/count, the train
      // is exactly periodic: the carrier that wraps from the end back to the
      // start lands precisely where the uniform spacing wants it, so the wrap
      // is invisible. Nothing is ever created or destroyed mid-run.
      // `ceil` rather than `round`, so the spacing only ever comes out at or
      // below the nominal — rounding down on a short wire would stretch its
      // train and leave a visible hole next to its neighbours. The floor stops
      // a very short wire from packing carriers into a solid line.
      const count = Math.max(1, Math.min(Math.ceil(length / DOT_SPACING), Math.floor(length / MIN_DOT_SPACING) || 1));
      const spacing = length / count;
      // Phase as a fraction of one spacing, so each wire advances at the same
      // apparent speed even though their exact spacings differ slightly.
      const phaseFraction = ((this.phase.get(wire.carrierId) ?? 0) / DOT_SPACING) % 1;

      for (let i = 0; i < count; i++) {
        // Half-open [0, length): a carrier sits at a wire's start but never at
        // its end, so the shared point at a junction carries exactly one and
        // adjacent wires cannot stack carriers on top of each other.
        const s = ((i + phaseFraction) * spacing) % length;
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
          // Measured back from the far end, so advancing phase walks these the
          // other way along the same wire. Still half-open: the only value
          // that would land on `length` is folded back to 0 by the modulo.
          //
          // Nothing may nudge these positions afterwards. An earlier attempt
          // to widen small cross-wire gaps by shifting electrons along +x
          // assumed every wire runs left to right; the loop's bottom wires run
          // right to left, so the "gap" came out hugely negative and the
          // correction marched their whole train off the side of the stage.
          // A carrier's position is a point on its wire, full stop.
          const back = (length - (i + phaseFraction) * spacing) % length;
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
        particles: (() => {
          const componentsPlaced = this.layout.network.components;
          const PADDING = 2; // px — smaller padding so adjacent wire carriers aren't hidden
          // Use asymmetric margins: keep left/right/top tight to avoid
          // long off-canvas trains, but allow a larger bottom margin so the
          // legend and lower wires remain visible.
          const MARGIN_LEFT = 40;
          const MARGIN_RIGHT = 40;
          const MARGIN_TOP = 40;
          const MARGIN_BOTTOM = Math.max(40, LEGEND_Y - (FRAME.y + FRAME.height) + 20);
          return this.chargeCarriers().map((p) => {
            const x = p.x as number;
            const y = p.y as number;
            // Out of frame: fully transparent. Use an expanded margin so
            // carriers near the frame edge (bottom/left/right) remain visible.
            if (
              x < FRAME.x - MARGIN_LEFT ||
              x > FRAME.x + FRAME.width + MARGIN_RIGHT ||
              y < FRAME.y - MARGIN_TOP ||
              y > FRAME.y + FRAME.height + MARGIN_BOTTOM
            ) {
              // Keep a very faint trace of out-of-frame particles to help
              // visual debugging — nearly invisible but confirms they're
              // being hidden due to framing rather than other logic.
              return { ...p, opacity: (p.opacity as number) * 0.05 } as ParticleInstance;
            }
            // If a particle lies inside a component's rendered bounding box
            // (with a small padding), hide it so dots do not sit on top of
            // symbols like the voltmeter or resistor. This is a tight bbox
            // test rather than a large circular radius so nearby wires are
            // not obscured when they pass close to a symbol.
            for (const placed of componentsPlaced) {
              const cx = placed.centre.x;
              const cy = placed.centre.y;
              const halfW = (placed.width ?? 0) / 2 + PADDING;
              const halfH = (placed.height ?? 0) / 2 + PADDING;
              if (x >= cx - halfW && x <= cx + halfW && y >= cy - halfH && y <= cy + halfH) {
                return { ...p, opacity: 0 } as ParticleInstance;
              }
            }
            return p;
          });
        })(),
      },
      group('circuit-symbols', symbols),
      group('circuit-cell', cellSymbol(this.layout.cellCentre, this.params.getAll().emf as number)),
      group('circuit-legend', this.legend()),
    ];
  }
}
