import { type Vec2, vec2 } from '@sci/core-math';
import { type FieldElement, compassAngleDeg, fieldMagnitude, traceFieldLine } from '@sci/engine-physics';
import { type ParamSchema, type ParticleInstance, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import { compassArt, sourceArtwork } from './artwork.js';
import type { FieldViewerConfig } from './config.js';
import { CENTRE, STAGE, TRACE_BOUNDS, defaultCompassPosition, elementsFor, seedsFor } from './geometry.js';

export { STAGE as FIELD_STAGE };

/** Arc length between direction markers on a field line, and how fast they travel. */
const MARKER_SPACING = 34;
const MARKER_SPEED = 26;

/** How quickly the compass needle settles, as a fraction of remaining error per second. */
const NEEDLE_RESPONSE = 9;

export interface FieldViewerState {
  readonly compassAngleDeg: number | null;
  readonly fieldStrength: number;
  readonly current: number;
  readonly turns: number;
  readonly reversed: boolean;
}

function buildSchema(config: FieldViewerConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {};
  if (config.current) {
    schema.current = {
      kind: 'number',
      label: 'Current',
      unit: 'A',
      min: config.current.min,
      max: config.current.max,
      step: config.current.step ?? 0.5,
      default: config.current.default,
    };
  }
  if (config.turns) {
    schema.turns = {
      kind: 'number',
      label: 'Number of turns',
      min: config.turns.min,
      max: config.turns.max,
      step: config.turns.step ?? 1,
      default: config.turns.default,
    };
  }
  if (config.allowReverse !== false) {
    schema.reversed = {
      kind: 'boolean',
      label: config.source === 'bar-magnet' ? 'Flip the poles' : 'Reverse the current',
      default: false,
    };
  }
  if (config.showCompass !== false) {
    schema.compassX = {
      kind: 'number',
      label: 'Compass position (across)',
      min: 20,
      max: STAGE.viewBoxWidth - 20,
      step: 5,
      default: (config.compassStart ?? defaultCompassPosition(config.source)).x,
    };
    schema.compassY = {
      kind: 'number',
      label: 'Compass position (up/down)',
      min: 20,
      max: STAGE.viewBoxHeight - 20,
      step: 5,
      default: (config.compassStart ?? defaultCompassPosition(config.source)).y,
    };
  }
  return schema;
}

/** Cumulative arc length along a polyline, for evenly spacing markers on it. */
function arcLengths(points: readonly Vec2[]): number[] {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Vec2;
    const b = points[i] as Vec2;
    lengths.push((lengths[i - 1] as number) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return lengths;
}

/** Point at arc length `s` along a polyline, by linear interpolation. */
function pointAt(points: readonly Vec2[], lengths: readonly number[], s: number): Vec2 | null {
  const total = lengths[lengths.length - 1] ?? 0;
  if (total <= 0 || s < 0 || s > total) return null;
  // Linear scan: these polylines are short and this runs a few dozen times a
  // frame, so a binary search would be noise.
  for (let i = 1; i < lengths.length; i++) {
    const prev = lengths[i - 1] as number;
    const next = lengths[i] as number;
    if (s <= next) {
      const t = next === prev ? 0 : (s - prev) / (next - prev);
      const a = points[i - 1] as Vec2;
      const b = points[i] as Vec2;
      return vec2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    }
  }
  return points[points.length - 1] ?? null;
}

/**
 * Field viewer template (PLAN.md §6.4): one simulation engine covering every
 * Ch 12 field source. A catalog entry is a source name plus this config.
 *
 * Two things move. Markers travel along the field lines at a steady rate,
 * which is what turns a static line diagram into something that reads as a
 * *directed* field. And the compass needle eases towards the local field
 * direction rather than snapping, because a real needle swings round and
 * settles — a needle that teleports reads as a bug, not as physics.
 */
export class FieldViewerSim extends SimulationEngine<ParamSchema, FieldViewerState> {
  readonly config: FieldViewerConfig;
  private elements: FieldElement[] = [];
  private lines: Vec2[][] = [];
  private lineLengths: number[][] = [];
  /** Field-defining params the traced lines currently correspond to. */
  private tracedSignature = '';
  private markerPhase = 0;
  /** Displayed needle angle, easing towards the true field direction. */
  private needleAngle: number | null = null;

  constructor(config: FieldViewerConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;
    this.retraceIfNeeded();

    this.probes.register({
      id: 'fieldStrength',
      label: 'Field strength at compass',
      format: (v: number) => (v > 0 ? v.toPrecision(3) : '0'),
      read: (state) => state.fieldStrength,
    });
    this.probes.register({
      id: 'compassAngle',
      label: 'Needle direction',
      unit: '°',
      format: (v: number | null) => (v === null ? 'no field' : `${((v + 360) % 360).toFixed(0)}`),
      read: (state) => state.compassAngleDeg,
    });
  }

  private sourceParams(): { current: number; turns: number; reversed: boolean } {
    const values = this.params.getAll();
    return {
      current: (values.current as number) ?? 1,
      turns: (values.turns as number) ?? 1,
      reversed: (values.reversed as boolean) ?? false,
    };
  }

  private compassPosition(): Vec2 {
    const values = this.params.getAll();
    if (values.compassX === undefined) return defaultCompassPosition(this.config.source);
    return vec2(values.compassX as number, values.compassY as number);
  }

  /**
   * Re-traces the field lines, but only when a parameter that changes the
   * field has actually moved.
   *
   * Tracing is by far the most expensive thing here — a solenoid is 2N
   * elements evaluated four times per RK4 step, hundreds of steps per line,
   * a dozen lines. Doing that every tick at 120 Hz would be pointless work,
   * since dragging the compass or advancing the marker animation does not
   * change a single line.
   */
  private retraceIfNeeded(): void {
    const params = this.sourceParams();
    const signature = `${params.current}|${params.turns}|${params.reversed}`;
    if (signature === this.tracedSignature && this.lines.length > 0) return;
    this.tracedSignature = signature;

    this.elements = elementsFor(this.config.source, params);
    // A zero current means no field at all: no lines to draw, and the compass
    // has nothing to align with. Honest, and it makes the current slider's
    // effect obvious at the bottom of its range.
    if (this.config.source !== 'bar-magnet' && params.current === 0) {
      this.lines = [];
      this.lineLengths = [];
      return;
    }

    this.lines = seedsFor(this.config.source)
      .map((seed) => traceFieldLine(this.elements, seed, { bounds: TRACE_BOUNDS, stepLength: 4, maxSteps: 500 }))
      .filter((line) => line.length > 3);
    this.lineLengths = this.lines.map(arcLengths);
  }

  protected onStep(dt: number): void {
    this.retraceIfNeeded();
    this.markerPhase = (this.markerPhase + MARKER_SPEED * dt) % MARKER_SPACING;

    const target = compassAngleDeg(this.elements, this.compassPosition());
    if (target === null) {
      this.needleAngle = null;
      return;
    }
    if (this.needleAngle === null) {
      this.needleAngle = target;
      return;
    }
    // Ease along the SHORTEST arc, so a needle at 350 degrees swinging to 10
    // turns 20 degrees forwards rather than 340 degrees backwards.
    let delta = ((target - this.needleAngle + 540) % 360) - 180;
    delta *= Math.min(1, NEEDLE_RESPONSE * dt);
    this.needleAngle = (this.needleAngle + delta + 360) % 360;
  }

  protected getState(): FieldViewerState {
    const params = this.sourceParams();
    return {
      compassAngleDeg: compassAngleDeg(this.elements, this.compassPosition()),
      fieldStrength: fieldMagnitude(this.elements, this.compassPosition()),
      current: params.current,
      turns: params.turns,
      reversed: params.reversed,
    };
  }

  override reset(seed?: number | string): void {
    super.reset(seed);
    this.markerPhase = 0;
    this.needleAngle = null;
    this.tracedSignature = '';
    this.retraceIfNeeded();
  }

  override describeState(): string {
    const state = this.getState();
    if (this.lines.length === 0) return `${this.config.title}: no current, so no magnetic field.`;
    const direction = state.compassAngleDeg === null ? 'no preferred direction (neutral point)' : `${((state.compassAngleDeg + 360) % 360).toFixed(0)}°`;
    return `${this.config.title}: compass needle points ${direction}.`;
  }

  /** Direction markers travelling along each field line. */
  private markers(): ParticleInstance[] {
    if (this.config.showFlowDirection === false) return [];
    const markers: ParticleInstance[] = [];
    this.lines.forEach((line, i) => {
      const lengths = this.lineLengths[i];
      if (!lengths) return;
      const total = lengths[lengths.length - 1] ?? 0;
      if (total <= 0) return;

      // Fixed count, spacing chosen to divide the line exactly — see the long
      // note in CircuitBoardSim.chargeCarriers(). Walking until `s` passes the
      // end instead makes the count change by one as the phase sweeps, so
      // markers blink in and out at the ends of every field line.
      const count = Math.max(1, Math.round(total / MARKER_SPACING));
      const spacing = total / count;
      const phaseFraction = (this.markerPhase / MARKER_SPACING) % 1;

      for (let k = 0; k < count; k++) {
        const s = ((k + phaseFraction) * spacing) % total;
        const p = pointAt(line, lengths, s);
        if (p) markers.push({ x: p.x, y: p.y, r: 2.4, fill: 'var(--sci-field-line)', opacity: 0.9 });
      }
    });
    return markers;
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const params = this.sourceParams();

    const lineNodes: SceneNode[] = this.lines.map((points, i) => ({
      type: 'polyline',
      id: `field-line-${i}`,
      points: points.map((p) => [p.x, p.y] as const),
      fill: 'none',
      stroke: 'var(--sci-field-line)',
      strokeWidth: 1.4,
    }));

    const compass = this.config.showCompass === false ? [] : compassArt(this.compassPosition(), this.needleAngle);

    this.anchors.publishAll({
      source: { position: CENTRE },
      compass: { position: this.compassPosition() },
    });

    return [
      group('field-lines', lineNodes),
      { type: 'particle-layer', id: 'field-markers', renderHint: 'svg', particles: this.markers() },
      group('field-source', sourceArtwork(this.config.source, params)),
      group('field-compass', compass),
    ];
  }
}
