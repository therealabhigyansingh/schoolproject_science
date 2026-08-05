import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { EmMachineConfig, RingKind } from './config.js';

export const EM_STAGE = { viewBoxWidth: 560, viewBoxHeight: 340 };

/** The field region between the pole pieces. */
const FIELD = { left: 120, right: 440, top: 40, bottom: 210, centreX: 280, centreY: 125 };
/** Half-length of the rotating coil, drawn edge-on. */
const COIL_RADIUS = 92;
/** The waveform trace under the machine. */
const TRACE = { x: 120, y: 240, width: 320, height: 78 };

const NORTH = 'var(--sci-pole-north)';
const SOUTH = 'var(--sci-pole-south)';
const METAL = 'var(--sci-conductor)';

/**
 * Width of the flux bump as the magnet passes the coil, in stage units. Only
 * the shape matters — it sets how sharply the induced emf peaks.
 */
const FLUX_WIDTH = 60;

export interface EmMachineState {
  readonly angleRad: number;
  readonly emf: number;
  readonly forceMagnitude: number;
  readonly torque: number;
  readonly magnetPosition: number;
  readonly ring: RingKind;
}

function buildSchema(config: EmMachineConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {};
  const add = (key: string, label: string, spec: EmMachineConfig['current'], unit?: string) => {
    if (!spec) return;
    schema[key] = { kind: 'number', label, unit, min: spec.min, max: spec.max, step: spec.step ?? 0.5, default: spec.default };
  };
  add('current', 'Current', config.current, 'A');
  add('field', 'Magnetic field strength', config.fieldStrength);
  add('speed', config.kind === 'induction' ? 'Speed the magnet is moved' : 'Rotation speed', config.speed);
  add('turns', 'Number of turns', config.turns);

  if (config.allowRingChoice) {
    schema.ring = {
      kind: 'select',
      label: 'Connection to the outside circuit',
      options: [
        { value: 'slip-ring', label: 'Slip rings (AC)' },
        { value: 'split-ring', label: 'Split ring / commutator (DC)' },
      ],
      default: config.ring ?? 'slip-ring',
    };
  }
  if (config.allowReverse !== false) {
    schema.reversed = {
      kind: 'boolean',
      label: config.kind === 'induction' ? 'Turn the magnet around' : 'Reverse the current',
      default: false,
    };
  }
  return schema;
}

/**
 * Electromagnetic machine template: the motor effect and its converse, on one
 * bench. A catalog entry names a `kind` and which quantities are adjustable.
 */
export class EmMachineSim extends SimulationEngine<ParamSchema, EmMachineState> {
  readonly config: EmMachineConfig;
  /** Rotation angle of the coil, or the phase of the magnet's motion. */
  private angle = 0;

  constructor(config: EmMachineConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;

    this.probes.register({
      id: 'emf',
      label: 'Induced emf',
      unit: 'V',
      format: (v: number) => v.toFixed(2),
      read: (state) => state.emf,
    });
    this.probes.register({
      id: 'force',
      label: 'Force on the conductor',
      unit: 'N',
      format: (v: number) => v.toFixed(2),
      read: (state) => state.forceMagnitude,
    });
    this.probes.register({
      id: 'torque',
      label: 'Turning effect',
      format: (v: number) => v.toFixed(2),
      read: (state) => state.torque,
    });
  }

  private num(key: string, fallback: number): number {
    const value = this.params.getAll()[key];
    return typeof value === 'number' ? value : fallback;
  }

  private get reversed(): boolean {
    return (this.params.getAll().reversed as boolean) ?? false;
  }

  private get ring(): RingKind {
    const chosen = this.params.getAll().ring;
    return (typeof chosen === 'string' ? (chosen as RingKind) : undefined) ?? this.config.ring ?? 'slip-ring';
  }

  /** Signed current, after the reverse toggle. */
  private get current(): number {
    return this.num('current', 2) * (this.reversed ? -1 : 1);
  }

  private get field(): number {
    return this.num('field', 1.5);
  }

  /**
   * Emf at a given phase.
   *
   * For a rotating coil this is Faraday's law applied to a coil turning in a
   * uniform field: the flux through it goes as cos(theta), so the emf goes as
   * sin(theta) — maximum when the coil is in the plane of the field and zero
   * when it is perpendicular to it.
   *
   * A split ring reverses the external connection every half turn, so the
   * output never changes sign. That is the whole difference between an AC and
   * a DC generator, and between them it is one `Math.abs`.
   */
  private emfAt(angle: number): number {
    if (this.config.kind === 'induction') return this.inductionEmfAt(angle);
    const amplitude = this.field * this.num('turns', 1) * this.num('speed', 2);
    const raw = amplitude * Math.sin(angle) * (this.reversed ? -1 : 1);
    return this.ring === 'split-ring' ? Math.abs(raw) : raw;
  }

  /**
   * Emf as a bar magnet is pushed through a coil and pulled back out.
   *
   * The flux linked with the coil rises to a peak as the magnet arrives and
   * falls again as it leaves, so the emf — its rate of change — peaks twice
   * with *opposite* signs. That sign reversal is the observation Activity 12.3
   * is built around, and it falls out of differentiating the flux rather than
   * being scripted.
   */
  private inductionEmfAt(angle: number): number {
    const amplitude = this.num('speed', 2);
    const position = Math.sin(angle) * 110;
    const velocity = Math.cos(angle) * 110 * amplitude;
    const flux = Math.exp(-((position / FLUX_WIDTH) ** 2));
    const dFluxDx = ((-2 * position) / FLUX_WIDTH ** 2) * flux;
    return -dFluxDx * velocity * this.field * this.num('turns', 1) * (this.reversed ? -1 : 1) * 0.4;
  }

  protected onStep(dt: number): void {
    const rate = this.num('speed', 2);
    // Wrapped so the phase never grows without bound and loses precision.
    this.angle = (this.angle + rate * dt) % (Math.PI * 2);
  }

  protected getState(): EmMachineState {
    // F = BIL, with L folded into the arbitrary scale.
    const force = Math.abs(this.field * this.current);
    return {
      angleRad: this.angle,
      emf: this.emfAt(this.angle),
      forceMagnitude: force,
      // Torque on a coil goes as sin of the angle between the coil's plane
      // and the field; a commutator keeps it one-way.
      torque: Math.abs(force * Math.sin(this.angle)),
      magnetPosition: Math.sin(this.angle) * 110,
      ring: this.ring,
    };
  }

  override reset(seed?: number | string): void {
    super.reset(seed);
    this.angle = 0;
  }

  override describeState(): string {
    const state = this.getState();
    switch (this.config.kind) {
      case 'force-on-conductor':
        return `${this.config.title}: the conductor is pushed with a force of ${state.forceMagnitude.toFixed(2)} N, at right angles to both the current and the field.`;
      case 'motor':
        return `${this.config.title}: the commutator reverses the current every half turn, so the coil keeps turning the same way.`;
      case 'induction':
        return state.emf > 0.01
          ? `${this.config.title}: the magnet is moving, so a current is induced.`
          : `${this.config.title}: the magnet is momentarily at rest — no change of flux, so no current.`;
      default:
        return `${this.config.title}: ${state.ring === 'split-ring' ? 'a split ring gives direct current' : 'slip rings give alternating current'}, ${state.emf.toFixed(2)} V right now.`;
    }
  }

  /** Pole pieces and the field lines between them. */
  private fieldArtwork(): SceneNode[] {
    const flip = this.reversed && this.config.kind !== 'induction';
    const nodes: SceneNode[] = [
      { type: 'rect', id: 'pole-left', x: FIELD.left - 46, y: FIELD.top, width: 40, height: FIELD.bottom - FIELD.top, fill: flip ? SOUTH : NORTH },
      { type: 'rect', id: 'pole-right', x: FIELD.right + 6, y: FIELD.top, width: 40, height: FIELD.bottom - FIELD.top, fill: flip ? NORTH : SOUTH },
      {
        type: 'text',
        id: 'pole-left-label',
        x: FIELD.left - 26,
        y: FIELD.top + 22,
        text: flip ? 'S' : 'N',
        fontSize: 17,
        fontWeight: 700,
        fill: '#ffffff',
        textAnchor: 'middle',
      },
      {
        type: 'text',
        id: 'pole-right-label',
        x: FIELD.right + 26,
        y: FIELD.top + 22,
        text: flip ? 'N' : 'S',
        fontSize: 17,
        fontWeight: 700,
        fill: '#ffffff',
        textAnchor: 'middle',
      },
    ];
    // Uniform field lines running pole to pole.
    for (let i = 0; i < 5; i++) {
      const y = FIELD.top + 20 + i * ((FIELD.bottom - FIELD.top - 40) / 4);
      nodes.push({
        type: 'line',
        id: `field-line-${i}`,
        x1: FIELD.left,
        y1: y,
        x2: FIELD.right,
        y2: y,
        stroke: 'var(--sci-field-line)',
        strokeWidth: 1.2,
        opacity: 0.55,
      });
    }
    return nodes;
  }

  /** A conductor seen end-on, marked for current direction. */
  private conductorEnd(id: string, x: number, y: number, outOfPage: boolean): SceneNode[] {
    const r = 9;
    const nodes: SceneNode[] = [
      { type: 'circle', id: `${id}-body`, cx: x, cy: y, r, fill: 'var(--surface-raised)', stroke: METAL, strokeWidth: 2 },
    ];
    if (outOfPage) {
      nodes.push({ type: 'circle', id: `${id}-dot`, cx: x, cy: y, r: 3, fill: METAL });
    } else {
      const d = r * 0.55;
      nodes.push({
        type: 'path',
        id: `${id}-cross`,
        d: `M ${x - d} ${y - d} L ${x + d} ${y + d} M ${x + d} ${y - d} L ${x - d} ${y + d}`,
        stroke: METAL,
        strokeWidth: 2,
        fill: 'none',
      });
    }
    return nodes;
  }

  /** A straight rod across the field, with the force it experiences. */
  private conductorArtwork(): SceneNode[] {
    const force = this.field * this.current;
    // Fleming's left-hand rule: current to the right in a field pointing
    // right-to-left gives a force out of that plane; drawn here as vertical.
    const displacement = Math.sin(this.angle) * 18;
    const y = FIELD.centreY + displacement;
    const arrowLength = Math.min(60, Math.abs(force) * 14);
    const direction = force >= 0 ? -1 : 1;

    const nodes: SceneNode[] = [
      { type: 'line', id: 'rod', x1: FIELD.left + 10, y1: y, x2: FIELD.right - 10, y2: y, stroke: METAL, strokeWidth: 6 },
      ...this.conductorEnd('rod-end', FIELD.centreX, y, this.current >= 0),
    ];

    if (arrowLength > 4) {
      const tipY = y + direction * arrowLength;
      nodes.push(
        { type: 'line', id: 'force-shaft', x1: FIELD.centreX, y1: y, x2: FIELD.centreX, y2: tipY, stroke: 'var(--sci-positive-charge)', strokeWidth: 3 },
        {
          type: 'polygon',
          id: 'force-head',
          points: [
            [FIELD.centreX, tipY + direction * 9],
            [FIELD.centreX - 6, tipY],
            [FIELD.centreX + 6, tipY],
          ],
          fill: 'var(--sci-positive-charge)',
        },
        {
          type: 'text',
          id: 'force-label',
          x: FIELD.centreX + 12,
          y: (y + tipY) / 2,
          text: `F = ${Math.abs(force).toFixed(2)} N`,
          fontSize: 11,
          fill: 'var(--sci-positive-charge)',
          textAnchor: 'start',
        },
      );
    }
    return nodes;
  }

  /** The rotating coil, drawn edge-on so the rotation is legible. */
  private coilArtwork(): SceneNode[] {
    const cos = Math.cos(this.angle);
    const dx = COIL_RADIUS * cos;
    // A little vertical spread so the coil reads as turning in three
    // dimensions rather than simply shrinking.
    const dy = 22 * Math.sin(this.angle);
    const left = { x: FIELD.centreX - dx, y: FIELD.centreY - dy };
    const right = { x: FIELD.centreX + dx, y: FIELD.centreY + dy };

    // With a split ring the current in each side reverses every half turn, so
    // the side nearest the north pole always carries current the same way and
    // the torque never reverses.
    const flipped = this.ring === 'split-ring' ? cos < 0 : false;
    const leftOutOfPage = flipped ? this.current < 0 : this.current >= 0;

    return [
      { type: 'line', id: 'coil-body', x1: left.x, y1: left.y, x2: right.x, y2: right.y, stroke: METAL, strokeWidth: 4 },
      ...this.conductorEnd('coil-left', left.x, left.y, leftOutOfPage),
      ...this.conductorEnd('coil-right', right.x, right.y, !leftOutOfPage),
      { type: 'circle', id: 'coil-axle', cx: FIELD.centreX, cy: FIELD.centreY, r: 3.5, fill: 'var(--border-strong)' },
    ];
  }

  /** Commutator or slip rings, with brushes. */
  private ringArtwork(): SceneNode[] {
    if (this.config.kind === 'force-on-conductor' || this.config.kind === 'induction') return [];
    const y = FIELD.bottom - 4;
    const split = this.ring === 'split-ring';
    return [
      { type: 'circle', id: 'ring-left', cx: FIELD.centreX - 16, cy: y, r: 12, fill: 'none', stroke: METAL, strokeWidth: 4 },
      { type: 'circle', id: 'ring-right', cx: FIELD.centreX + 16, cy: y, r: 12, fill: 'none', stroke: METAL, strokeWidth: 4 },
      { type: 'rect', id: 'brush-left', x: FIELD.centreX - 40, y: y - 5, width: 12, height: 10, fill: 'var(--sci-circuit-wire)' },
      { type: 'rect', id: 'brush-right', x: FIELD.centreX + 28, y: y - 5, width: 12, height: 10, fill: 'var(--sci-circuit-wire)' },
      {
        type: 'text',
        id: 'ring-label',
        x: FIELD.centreX,
        y: y + 30,
        text: split ? 'split ring (commutator)' : 'slip rings',
        fontSize: 11,
        fill: 'var(--text-tertiary)',
        textAnchor: 'middle',
      },
    ];
  }

  /** The bar magnet and coil of the induction experiment. */
  private inductionArtwork(): SceneNode[] {
    const x = FIELD.centreX + this.getState().magnetPosition;
    const flip = this.reversed;
    return [
      // The coil, seen from the side as a stack of turns.
      ...Array.from({ length: 5 }, (_, i) => ({
        type: 'ellipse' as const,
        id: `induction-coil-${i}`,
        cx: FIELD.centreX - 40 + i * 20,
        cy: FIELD.centreY,
        rx: 7,
        ry: 40,
        fill: 'none',
        stroke: METAL,
        strokeWidth: 2,
      })),
      { type: 'rect', id: 'magnet-left', x: x - 44, y: FIELD.centreY - 13, width: 44, height: 26, fill: flip ? SOUTH : NORTH },
      { type: 'rect', id: 'magnet-right', x, y: FIELD.centreY - 13, width: 44, height: 26, fill: flip ? NORTH : SOUTH },
      {
        type: 'text',
        id: 'magnet-left-label',
        x: x - 22,
        y: FIELD.centreY + 5,
        text: flip ? 'S' : 'N',
        fontSize: 14,
        fontWeight: 700,
        fill: '#ffffff',
        textAnchor: 'middle',
      },
      {
        type: 'text',
        id: 'magnet-right-label',
        x: x + 22,
        y: FIELD.centreY + 5,
        text: flip ? 'N' : 'S',
        fontSize: 14,
        fontWeight: 700,
        fill: '#ffffff',
        textAnchor: 'middle',
      },
    ];
  }

  /**
   * A galvanometer whose needle follows the induced emf — the instrument the
   * textbook activity actually watches.
   */
  private galvanometer(): SceneNode[] {
    if (this.config.kind === 'force-on-conductor' || this.config.kind === 'motor') return [];
    const cx = 500;
    const cy = 90;
    const emf = this.getState().emf;
    const deflection = Math.max(-60, Math.min(60, emf * 22));
    return [
      { type: 'circle', id: 'galv-body', cx, cy, r: 30, fill: 'var(--surface-raised)', stroke: 'var(--border-strong)', strokeWidth: 2 },
      {
        type: 'group',
        id: 'galv-needle',
        transform: `translate(${cx} ${cy}) rotate(${deflection})`,
        children: [{ type: 'line', id: 'galv-needle-line', x1: 0, y1: 0, x2: 0, y2: -24, stroke: 'var(--sci-positive-charge)', strokeWidth: 2.5 }],
      },
      { type: 'text', id: 'galv-zero', x: cx, y: cy + 44, text: 'galvanometer', fontSize: 10.5, fill: 'var(--text-tertiary)', textAnchor: 'middle' },
    ];
  }

  /**
   * The output waveform, plotted from the emf over one and a half turns up to
   * the present. Computed from the phase rather than accumulated in a buffer,
   * so it is exactly reproducible and needs no history to reset.
   */
  private waveform(): SceneNode[] {
    if (this.config.kind === 'force-on-conductor') return [];
    const samples = 160;
    const span = Math.PI * 3;
    const amplitude = Math.max(0.4, this.field * this.num('turns', 1) * this.num('speed', 2));
    const points: (readonly [number, number])[] = [];
    for (let i = 0; i <= samples; i++) {
      const phase = this.angle - span + (span * i) / samples;
      const value = this.emfAt(phase);
      const x = TRACE.x + (TRACE.width * i) / samples;
      const y = TRACE.y + TRACE.height / 2 - (value / amplitude) * (TRACE.height / 2 - 4);
      points.push([x, y] as const);
    }

    return [
      { type: 'rect', id: 'trace-frame', x: TRACE.x, y: TRACE.y, width: TRACE.width, height: TRACE.height, fill: 'var(--surface-raised)', stroke: 'var(--border-default)', strokeWidth: 1 },
      { type: 'line', id: 'trace-zero', x1: TRACE.x, y1: TRACE.y + TRACE.height / 2, x2: TRACE.x + TRACE.width, y2: TRACE.y + TRACE.height / 2, stroke: 'var(--text-tertiary)', strokeWidth: 1 },
      { type: 'polyline', id: 'trace-line', points, fill: 'none', stroke: 'var(--brand-500, #2563eb)', strokeWidth: 2 },
      {
        type: 'text',
        id: 'trace-label',
        x: TRACE.x + TRACE.width / 2,
        y: TRACE.y + TRACE.height + 16,
        text: this.config.kind === 'induction' ? 'induced current against time' : 'output against time',
        fontSize: 11,
        fill: 'var(--text-tertiary)',
        textAnchor: 'middle',
      },
    ];
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const kind = this.config.kind;
    const machine: SceneNode[] =
      kind === 'induction' ? this.inductionArtwork() : kind === 'force-on-conductor' ? this.conductorArtwork() : this.coilArtwork();
    const field = kind === 'induction' ? [] : this.fieldArtwork();

    this.anchors.publishAll({ machineCentre: { position: { x: FIELD.centreX, y: FIELD.centreY } } });

    return [
      group('em-field', field),
      group('em-machine', machine),
      group('em-rings', this.ringArtwork()),
      group('em-galvanometer', this.galvanometer()),
      group('em-trace', this.waveform()),
    ];
  }
}
