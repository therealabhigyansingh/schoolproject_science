import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { PlotBenchConfig, PlotParams } from './config.js';

export const PLOT_STAGE = { viewBoxWidth: 480, viewBoxHeight: 320 };

/** Margins leave room for tick labels and axis titles. */
const PLOT_AREA = { x: 62, y: 24, width: 386, height: 236 };

/** Samples across the x axis. Enough to look smooth without being wasteful. */
const SAMPLES = 220;

export interface PlotBenchState {
  readonly cursorX: number;
}

function buildSchema(config: PlotBenchConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {};
  for (const control of config.controls ?? []) {
    if (control.kind === 'select') {
      schema[control.key] = { kind: 'select', label: control.label, options: control.options, default: control.default };
    } else {
      schema[control.key] = {
        kind: 'number',
        label: control.label,
        unit: control.unit,
        min: control.min,
        max: control.max,
        step: control.step ?? 0.1,
        default: control.default,
      };
    }
  }
  const cursor = config.cursor;
  if (cursor) {
    schema.cursorX = {
      kind: 'number',
      label: cursor.label,
      unit: config.x.unit,
      min: cursor.min ?? config.x.min,
      max: cursor.max ?? config.x.max,
      step: cursor.step ?? 0.5,
      default: cursor.default ?? (config.x.min + config.x.max) / 2,
    };
  }
  return schema;
}

/** Rounds a span to a readable tick interval — 1, 2 or 5 times a power of ten. */
function niceStep(span: number, targetTicks: number): number {
  const raw = span / Math.max(1, targetTicks);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalised = raw / magnitude;
  const step = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10;
  return step * magnitude;
}

function formatTick(value: number, step: number): string {
  const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

/**
 * Plot bench template: a live graph of the relations a catalog entry supplies.
 * Sliders move the constants; the curves redraw every frame.
 */
export class PlotBenchSim extends SimulationEngine<ParamSchema, PlotBenchState> {
  readonly config: PlotBenchConfig;

  constructor(config: PlotBenchConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;

    for (const readout of config.readouts ?? []) {
      const digits = readout.digits ?? 2;
      this.probes.register({
        id: readout.id,
        label: readout.label,
        unit: readout.unit,
        format: (v: number | null) => (v === null || !Number.isFinite(v) ? '—' : v.toFixed(digits)),
        read: () => readout.compute(this.plotParams(), this.cursorX),
      });
    }
  }

  private plotParams(): PlotParams {
    return this.params.getAll() as PlotParams;
  }

  private get cursorX(): number {
    const value = this.params.getAll().cursorX;
    return typeof value === 'number' ? value : (this.config.x.min + this.config.x.max) / 2;
  }

  private toScreenX(x: number): number {
    const { min, max } = this.config.x;
    return PLOT_AREA.x + ((x - min) / (max - min)) * PLOT_AREA.width;
  }

  /**
   * The y axis actually in use, which may be taller than the configured one.
   * See `PlotAxis.grows`.
   */
  private yAxis(): { min: number; max: number } {
    const { min, max, grows } = this.config.y;
    if (!grows) return { min, max };

    const params = this.plotParams();
    let peak = max;
    for (const curve of this.config.curves) {
      for (let i = 0; i <= SAMPLES; i++) {
        const x = this.config.x.min + ((this.config.x.max - this.config.x.min) * i) / SAMPLES;
        const y = curve.evaluate(x, params);
        if (y !== null && Number.isFinite(y)) peak = Math.max(peak, y);
      }
    }
    // Round up to a tick boundary so the top of the axis carries a label.
    const step = niceStep(peak - min, 5);
    return { min, max: Math.ceil((peak - min) / step) * step + min };
  }

  private toScreenY(y: number): number {
    const { min, max } = this.yAxis();
    // Screen y grows downwards, so a larger value sits higher up.
    return PLOT_AREA.y + PLOT_AREA.height - ((y - min) / (max - min)) * PLOT_AREA.height;
  }

  protected onStep(): void {
    // Nothing evolves with time; the curves are a pure function of the params.
  }

  protected getState(): PlotBenchState {
    return { cursorX: this.cursorX };
  }

  override describeState(): string {
    const parts = (this.config.readouts ?? [])
      .map((readout) => {
        const value = this.probes.getFormatted(readout.id);
        return value && value !== '—' ? `${readout.label} ${value}${readout.unit ?? ''}` : null;
      })
      .filter((part): part is string => part !== null);
    return parts.length > 0 ? `${this.config.title}: ${parts.join(', ')}.` : this.config.title;
  }

  /**
   * Samples one curve into screen-space runs.
   *
   * Split into separate polylines wherever the relation is undefined or leaves
   * the visible range. The mirror and lens formulae both have a pole at u = f,
   * and a single polyline through it would draw a near-vertical line straight
   * across the graph joining +infinity to −infinity — which looks like part of
   * the curve and is not.
   */
  private sampleCurve(evaluate: (x: number, params: PlotParams) => number | null): (readonly [number, number])[][] {
    const params = this.plotParams();
    const { min, max } = this.config.x;
    const yAxis = this.yAxis();
    const runs: (readonly [number, number])[][] = [];
    let run: (readonly [number, number])[] = [];

    for (let i = 0; i <= SAMPLES; i++) {
      const x = min + ((max - min) * i) / SAMPLES;
      const y = evaluate(x, params);
      const visible = y !== null && Number.isFinite(y) && y >= yAxis.min && y <= yAxis.max;
      if (!visible) {
        if (run.length > 1) runs.push(run);
        run = [];
        continue;
      }
      run.push([this.toScreenX(x), this.toScreenY(y as number)] as const);
    }
    if (run.length > 1) runs.push(run);
    return runs;
  }

  private axesArtwork(): SceneNode[] {
    const nodes: SceneNode[] = [
      {
        type: 'rect',
        id: 'plot-area',
        x: PLOT_AREA.x,
        y: PLOT_AREA.y,
        width: PLOT_AREA.width,
        height: PLOT_AREA.height,
        fill: 'var(--surface-raised)',
        stroke: 'var(--border-default)',
        strokeWidth: 1,
      },
    ];

    const xStep = niceStep(this.config.x.max - this.config.x.min, 6);
    const yAxis = this.yAxis();
    const yStep = niceStep(yAxis.max - yAxis.min, 5);

    for (let v = Math.ceil(this.config.x.min / xStep) * xStep; v <= this.config.x.max + 1e-9; v += xStep) {
      const sx = this.toScreenX(v);
      nodes.push(
        { type: 'line', id: `grid-x-${v.toFixed(4)}`, x1: sx, y1: PLOT_AREA.y, x2: sx, y2: PLOT_AREA.y + PLOT_AREA.height, stroke: 'var(--border-subtle, #e5e7eb)', strokeWidth: 0.8 },
        {
          type: 'text',
          id: `tick-x-${v.toFixed(4)}`,
          x: sx,
          y: PLOT_AREA.y + PLOT_AREA.height + 15,
          text: formatTick(v, xStep),
          fontSize: 10,
          fill: 'var(--text-tertiary)',
          textAnchor: 'middle',
        },
      );
    }

    for (let v = Math.ceil(yAxis.min / yStep) * yStep; v <= yAxis.max + 1e-9; v += yStep) {
      const sy = this.toScreenY(v);
      nodes.push(
        { type: 'line', id: `grid-y-${v.toFixed(4)}`, x1: PLOT_AREA.x, y1: sy, x2: PLOT_AREA.x + PLOT_AREA.width, y2: sy, stroke: 'var(--border-subtle, #e5e7eb)', strokeWidth: 0.8 },
        {
          type: 'text',
          id: `tick-y-${v.toFixed(4)}`,
          x: PLOT_AREA.x - 8,
          y: sy + 3.5,
          text: formatTick(v, yStep),
          fontSize: 10,
          fill: 'var(--text-tertiary)',
          textAnchor: 'end',
        },
      );
    }

    if (this.config.x.zeroLine && this.config.x.min < 0 && this.config.x.max > 0) {
      const sx = this.toScreenX(0);
      nodes.push({ type: 'line', id: 'axis-zero-x', x1: sx, y1: PLOT_AREA.y, x2: sx, y2: PLOT_AREA.y + PLOT_AREA.height, stroke: 'var(--text-tertiary)', strokeWidth: 1.4 });
    }
    if (this.config.y.zeroLine && yAxis.min < 0 && yAxis.max > 0) {
      const sy = this.toScreenY(0);
      nodes.push({ type: 'line', id: 'axis-zero-y', x1: PLOT_AREA.x, y1: sy, x2: PLOT_AREA.x + PLOT_AREA.width, y2: sy, stroke: 'var(--text-tertiary)', strokeWidth: 1.4 });
    }

    const xTitle = this.config.x.unit ? `${this.config.x.label} (${this.config.x.unit})` : this.config.x.label;
    const yTitle = this.config.y.unit ? `${this.config.y.label} (${this.config.y.unit})` : this.config.y.label;
    nodes.push(
      {
        type: 'text',
        id: 'axis-title-x',
        x: PLOT_AREA.x + PLOT_AREA.width / 2,
        y: PLOT_AREA.y + PLOT_AREA.height + 32,
        text: xTitle,
        fontSize: 12,
        fontWeight: 600,
        fill: 'var(--text-secondary)',
        textAnchor: 'middle',
      },
      {
        type: 'text',
        id: 'axis-title-y',
        x: 0,
        y: 0,
        text: yTitle,
        fontSize: 12,
        fontWeight: 600,
        fill: 'var(--text-secondary)',
        textAnchor: 'middle',
        transform: `translate(16 ${PLOT_AREA.y + PLOT_AREA.height / 2}) rotate(-90)`,
      },
    );
    return nodes;
  }

  private cursorArtwork(): SceneNode[] {
    if (!this.config.cursor) return [];
    const sx = this.toScreenX(this.cursorX);
    const nodes: SceneNode[] = [
      { type: 'line', id: 'cursor-line', x1: sx, y1: PLOT_AREA.y, x2: sx, y2: PLOT_AREA.y + PLOT_AREA.height, stroke: 'var(--brand-500, #2563eb)', strokeWidth: 1.4, strokeDasharray: '4 3' },
    ];
    const params = this.plotParams();
    const yAxis = this.yAxis();
    this.config.curves.forEach((curve, index) => {
      const y = curve.evaluate(this.cursorX, params);
      if (y === null || !Number.isFinite(y) || y < yAxis.min || y > yAxis.max) return;
      nodes.push({ type: 'circle', id: `cursor-dot-${index}`, cx: sx, cy: this.toScreenY(y), r: 4, fill: curve.colour });
    });
    return nodes;
  }

  private legendArtwork(): SceneNode[] {
    if (this.config.curves.length < 2) return [];
    return this.config.curves.flatMap((curve, index) => {
      const y = PLOT_AREA.y + 14 + index * 16;
      return [
        { type: 'line', id: `legend-swatch-${index}`, x1: PLOT_AREA.x + 12, y1: y, x2: PLOT_AREA.x + 32, y2: y, stroke: curve.colour, strokeWidth: 2.4 },
        {
          type: 'text',
          id: `legend-label-${index}`,
          x: PLOT_AREA.x + 38,
          y: y + 4,
          text: curve.label,
          fontSize: 11,
          fill: 'var(--text-secondary)',
          textAnchor: 'start',
        },
      ] as SceneNode[];
    });
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const curves: SceneNode[] = this.config.curves.flatMap((curve) =>
      this.sampleCurve(curve.evaluate).map((run, runIndex) => ({
        type: 'polyline' as const,
        id: `curve-${curve.id}-${runIndex}`,
        points: run,
        fill: 'none',
        stroke: curve.colour,
        strokeWidth: 2.4,
      })),
    );

    return [
      group('plot-axes', this.axesArtwork()),
      group('plot-curves', curves),
      group('plot-cursor', this.cursorArtwork()),
      group('plot-legend', this.legendArtwork()),
    ];
  }
}
