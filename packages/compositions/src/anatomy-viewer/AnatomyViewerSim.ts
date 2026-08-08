import { buildAnnotationScene, type LabelSpec } from '@sci/engine-annotate';
import { type ParamSchema, type ParticleInstance, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { AnatomyFlow, AnatomyPart, AnatomyViewerConfig } from './config.js';
import { plateById } from './plates.js';

/**
 * Every plate is drawn into a stage this wide, whatever its own units are.
 *
 * The donated drawings disagree about scale by more than two orders of
 * magnitude — the endocrine plate is 262 units across and the sarcomere is
 * 18010. Label type, dot sizes and the spotlight are all sized in stage units,
 * so without this a font size that suited one plate would be invisible on
 * another. Configs still give positions in their plate's own coordinates; this
 * is the only place the conversion happens.
 */
const STAGE_WIDTH = 1000;

/**
 * The paper these drawings are printed on.
 *
 * Every plate is ink-and-wash artwork made for a white page: black outlines,
 * white fills, and no background of its own. Dropped straight onto the app's
 * dark stage the outlines vanish and the leader lines with them. So the plate
 * gets a light ground of its own in both themes — the same decision as mounting
 * a photograph, and for the same reason. Everything drawn on top of it is
 * coloured for a light background, not for the theme.
 */
const PLATE_GROUND = '#f7f9fc';
const PLATE_INK = '#1f2937';

/**
 * The dot marking a part.
 *
 * Slate rather than the brand blue it started as: on a plate where blood is
 * flowing, a blue dot on the diagram and a blue dot of deoxygenated blood are
 * the same dot, and a class cannot tell which of them the teacher means. A
 * neutral reads as annotation — something laid over the drawing rather than
 * something in it.
 */
const MARKER_FILL = '#475569';

/**
 * Big. This is read from the back of a classroom, on a stage that is usually
 * drawn at well under half its nominal 1000 units wide — a size that looks
 * generous here is ordinary on a projector.
 */
const LABEL_FONT_SIZE = 28;

/**
 * The height `engine-annotate` gives a label box of that font size, and the
 * distance it settles *above* its anchor once the layout relaxes (see
 * `relaxLabelLayout`: a label's rest target is its anchor minus one box
 * height). Adding it back to the offset lands the label where the config asked
 * for it rather than one box high of it — `AnatomyViewerSim.test.ts` holds the
 * two in step.
 */
const LABEL_BOX_HEIGHT = LABEL_FONT_SIZE + 12;

/** Radius of the lit circle when walking through parts one at a time. */
const SPOTLIGHT_RADIUS = STAGE_WIDTH * 0.085;

/**
 * What each kind of flow looks like.
 *
 * Blue for deoxygenated and red for oxygenated because that is the convention
 * these drawings themselves already use for the chambers — a class reading the
 * blue right ventricle should see blue blood coming out of it. Like everything
 * else drawn over a plate, these are literal colours rather than tokens,
 * because the plate's ground is light in both themes.
 *
 * Deliberately *not* distinguished by shape as well, which is the rule
 * elsewhere in this project: oxygenated and deoxygenated blood are the same
 * blood in two states, and drawing them as two different shapes would teach
 * that they are two different substances. What separates them here instead is
 * that they are on visibly different sides of the organ, and the caption names
 * which route is which.
 */
const FLOW_STYLE = {
  'deoxygenated-blood': { fill: '#3f51b5', radius: 7 },
  'oxygenated-blood': { fill: '#d32f2f', radius: 7 },
  air: { fill: '#0288d1', radius: 6 },
  food: { fill: '#8d6e63', radius: 8 },
  filtrate: { fill: '#f9a825', radius: 6 },
  water: { fill: '#0097a7', radius: 6 },
} as const;

/** Plate units per second, when a flow does not say. */
const DEFAULT_FLOW_SPEED = 90;

/**
 * One particle per this many stage units of route.
 *
 * Close enough that a route reads as a stream running along a vessel. Spaced
 * much more widely, the same particles read as unrelated dots scattered over
 * the drawing, which is the opposite of the thing being shown.
 */
const STAGE_UNITS_PER_PARTICLE = 34;

/** A route resolved into stage coordinates, with the running length needed to walk it. */
interface FlowPath {
  readonly flow: AnatomyFlow;
  readonly points: readonly { x: number; y: number }[];
  /** Cumulative distance to the start of each segment; last entry is the total. */
  readonly lengths: readonly number[];
  readonly total: number;
  readonly count: number;
}

export type LabelMode = 'all' | 'one' | 'none';

export interface AnatomyViewerState {
  readonly partCount: number;
  readonly mode: LabelMode;
  /** The part being pointed at, when walking through one at a time. */
  readonly focused: AnatomyPart | undefined;
  readonly focusedIndex: number;
}

function buildSchema(config: AnatomyViewerConfig): ParamSchema {
  const schema: ParamSchema = {
    labels: {
      kind: 'select',
      label: 'Labels',
      options: [
        { value: 'one', label: 'One part at a time' },
        { value: 'all', label: 'Show every label' },
        { value: 'none', label: 'Hide them — let the class name the parts' },
      ],
      default: 'one',
      description: 'Hiding the labels leaves the pointers in place, so a class can be asked what each one points to.',
    },
    part: {
      kind: 'number',
      label: 'Which part',
      min: 1,
      max: Math.max(1, config.parts.length),
      step: 1,
      default: 1,
      description: 'Used when the labels are shown one part at a time.',
    },
  };

  if (config.flows?.length) {
    schema.flow = {
      kind: 'boolean',
      label: 'Show what is flowing',
      default: true,
      description: 'Turn it off to talk about the parts without the movement pulling the eye.',
    };
  }
  return schema;
}

/**
 * Anatomy viewer template: a prepared drawing, the parts on it, and three ways
 * to show them — all the labels at once, one at a time with the rest of the
 * drawing dimmed, or none at all so the class has to supply them.
 *
 * Nothing here moves on its own. That is the point: it is the diagram a
 * teacher talks over, and what changes is which part is being talked about.
 */
export class AnatomyViewerSim extends SimulationEngine<ParamSchema, AnatomyViewerState> {
  readonly config: AnatomyViewerConfig;
  /** Plate units -> stage units. */
  private readonly scale: number;
  private readonly view: readonly [number, number, number, number];
  readonly stageHeight: number;
  /** Parts in the order the walkthrough visits them. */
  private readonly walk: readonly AnatomyPart[];
  /** Routes resolved into stage coordinates once, since neither they nor the plate move. */
  private readonly paths: readonly FlowPath[];

  constructor(config: AnatomyViewerConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;

    const plate = plateById(config.plate);
    this.view = config.view ?? plate.viewBox;
    this.scale = STAGE_WIDTH / this.view[2];
    this.stageHeight = this.view[3] * this.scale;

    const byId = new Map(config.parts.map((part) => [part.id, part]));
    const ordered = (config.walkOrder ?? []).map((id) => byId.get(id)).filter((part): part is AnatomyPart => part !== undefined);
    // Anything the walk order forgot still has to be reachable, or a part
    // would exist on the diagram that the controls could never get to.
    const named = new Set(ordered.map((part) => part.id));
    this.walk = [...ordered, ...config.parts.filter((part) => !named.has(part.id))];

    this.paths = (config.flows ?? []).map((flow) => {
      const points = flow.through.map((point) => this.toStage(point));
      const lengths: number[] = [0];
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1] as { x: number; y: number };
        const b = points[i] as { x: number; y: number };
        lengths.push((lengths[i - 1] as number) + Math.hypot(b.x - a.x, b.y - a.y));
      }
      const total = lengths[lengths.length - 1] ?? 0;
      return { flow, points, lengths, total, count: Math.max(4, Math.round(total / STAGE_UNITS_PER_PARTICLE)) };
    });

    this.probes.register({
      id: 'partCount',
      label: 'Parts labelled',
      format: (v: number) => String(v),
      read: (state) => state.partCount,
    });
    this.probes.register({
      id: 'focused',
      label: 'Showing',
      format: (v: string) => v,
      read: (state) => state.focused?.name ?? 'every part at once',
    });
  }

  private get mode(): LabelMode {
    return (this.params.getAll().labels as LabelMode) ?? 'one';
  }

  /** Zero-based index into the walk order; the control is 1-based for the classroom. */
  private get focusedIndex(): number {
    const raw = (this.params.getAll().part as number) ?? 1;
    return Math.min(this.walk.length - 1, Math.max(0, Math.round(raw) - 1));
  }

  /** The part currently being walked to, or undefined when every label shows. */
  get focusedPart(): AnatomyPart | undefined {
    return this.getState().focused;
  }

  /** The walk order the controls step through, for callers that number the parts. */
  get orderedParts(): readonly AnatomyPart[] {
    return this.walk;
  }

  /** Whether this plate has anything moving through it at all. */
  get animated(): boolean {
    return this.paths.length > 0;
  }

  private get flowVisible(): boolean {
    return this.animated && (this.params.getAll().flow as boolean) !== false;
  }

  protected onStep(): void {
    // Nothing to integrate: where the flow has got to is a function of elapsed
    // time, computed in `flow()`. Keeping it that way means the picture is the
    // same after one 4-second step as after four hundred 10ms ones, which is
    // the determinism contract (PLAN.md §4.2).
  }

  protected getState(): AnatomyViewerState {
    const index = this.focusedIndex;
    return {
      partCount: this.config.parts.length,
      mode: this.mode,
      focused: this.mode === 'one' ? this.walk[index] : undefined,
      focusedIndex: index,
    };
  }

  override describeState(): string {
    const state = this.getState();
    // Which stream is which cannot be got from a still screenshot or a screen
    // reader, and the routes are only told apart by colour — so the caption
    // says it in words.
    const flowing = this.flowVisible ? ` Flowing: ${this.paths.map((path) => path.flow.label).join('; ')}.` : '';

    if (state.mode === 'none') {
      return `${this.config.title}: ${state.partCount} parts are marked on the diagram, with their names hidden.${flowing}`;
    }
    if (state.focused) {
      return `${this.config.title}: part ${state.focusedIndex + 1} of ${this.walk.length} — ${state.focused.name}. ${state.focused.note}${flowing}`;
    }
    return `${this.config.title}: all ${state.partCount} parts labelled — ${this.config.parts.map((part) => part.name).join(', ')}.${flowing}`;
  }

  /** Plate coordinates -> stage coordinates. */
  private toStage(point: readonly [number, number]): { x: number; y: number } {
    return { x: (point[0] - this.view[0]) * this.scale, y: (point[1] - this.view[1]) * this.scale };
  }

  /** The drawing itself, on its light ground, placed so its own coordinates are the scene's. */
  private plateNodes(): SceneNode[] {
    const plate = plateById(this.config.plate);
    const [vbx, vby, vbw, vbh] = plate.viewBox;
    const origin = this.toStage([vbx, vby]);
    return [
      {
        type: 'rect',
        id: 'anatomy-plate-ground',
        x: 0,
        y: 0,
        width: STAGE_WIDTH,
        height: this.stageHeight,
        rx: 10,
        fill: PLATE_GROUND,
      },
      {
        type: 'image',
        id: 'anatomy-plate',
        href: plate.url,
        x: origin.x,
        y: origin.y,
        width: vbw * this.scale,
        height: vbh * this.scale,
        label: this.config.title,
      },
    ];
  }

  /**
   * Dims everything but the part in focus.
   *
   * One filled path rather than a shape with a cut-out: the outer rectangle is
   * wound one way and the circle the other, so the default non-zero fill rule
   * leaves a hole exactly where the circle is. That keeps it a single node the
   * reconciler can update by changing one attribute as the focus moves.
   */
  private spotlight(): SceneNode[] {
    const state = this.getState();
    if (!state.focused) return [];
    const { x, y } = this.toStage(state.focused.at);
    const r = SPOTLIGHT_RADIUS;
    const outer = `M 0 0 H ${STAGE_WIDTH} V ${this.stageHeight} H 0 Z`;
    // Sweep flag 0 — the opposite winding to the rectangle, which is what
    // makes this subtract rather than add.
    const hole = `M ${x + r} ${y} A ${r} ${r} 0 1 0 ${x - r} ${y} A ${r} ${r} 0 1 0 ${x + r} ${y} Z`;
    return [
      {
        type: 'path',
        id: 'anatomy-spotlight',
        d: `${outer} ${hole}`,
        // Fades the rest of the drawing towards its own paper rather than
        // blacking it out: the class can still see the whole organ and where
        // the part in focus sits within it, which is most of the point.
        fill: PLATE_GROUND,
        opacity: 0.66,
        stroke: 'none',
      },
    ];
  }

  /** Where a route has got to, `distance` along it, in stage coordinates. */
  private pointAlong(path: FlowPath, distance: number): { x: number; y: number } {
    const { points, lengths } = path;
    const first = points[0] as { x: number; y: number };
    if (points.length < 2 || path.total === 0) return first;

    // The segment this distance falls in. Routes here are a dozen points at
    // most, so a scan costs less than the bookkeeping to avoid it.
    let i = 1;
    while (i < lengths.length - 1 && (lengths[i] as number) < distance) i++;

    const start = points[i - 1] as { x: number; y: number };
    const end = points[i] as { x: number; y: number };
    const segmentStart = lengths[i - 1] as number;
    const segmentLength = (lengths[i] as number) - segmentStart;
    const t = segmentLength > 0 ? (distance - segmentStart) / segmentLength : 0;
    return { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
  }

  /**
   * What is travelling through the organ, at this instant.
   *
   * Emitted as a particle layer rather than as one node per drop, so a plate
   * carrying several routes stays a handful of scene nodes however many
   * particles are on them.
   */
  private flow(): SceneNode[] {
    if (!this.flowVisible) return [];

    return this.paths.map((path) => {
      const style = FLOW_STYLE[path.flow.carries];
      const speed = (path.flow.speed ?? DEFAULT_FLOW_SPEED) * this.scale;
      const travelled = this.simulationTime * speed;
      const particles: ParticleInstance[] = [];

      for (let i = 0; i < path.count; i++) {
        // Evenly spaced along the route and all moving together, so the run
        // reads as a stream rather than as unrelated dots. Wrapping at the end
        // sends each one back to the start, which is what circulation is.
        const offset = (travelled + (i / path.count) * path.total) % path.total;
        const { x, y } = this.pointAlong(path, offset);
        particles.push({ x, y, r: style.radius, fill: style.fill, opacity: 0.92 });
      }

      return {
        type: 'particle-layer' as const,
        id: `anatomy-flow-${path.flow.id}`,
        // SVG rather than canvas: this is tens of particles, far below the
        // node budget where the canvas overlay starts to pay (PLAN.md §9), and
        // staying in SVG keeps them in the same stacking order as the plate.
        renderHint: 'svg' as const,
        particles,
        label: path.flow.label,
      };
    });
  }

  /** A dot on every part, whether or not its name is currently showing. */
  private markers(): SceneNode[] {
    const state = this.getState();
    return this.config.parts.map((part) => {
      const { x, y } = this.toStage(part.at);
      const isFocus = state.focused?.id === part.id;
      return {
        type: 'circle' as const,
        id: `anatomy-marker-${part.id}`,
        cx: x,
        cy: y,
        // Focus is marked by size as well as colour — the same rule the rest of
        // the project follows, so it survives a colour-blind viewer and a
        // washed-out projector.
        r: isFocus ? 15 : 9,
        fill: isFocus ? 'var(--accent-500)' : MARKER_FILL,
        stroke: PLATE_GROUND,
        strokeWidth: 3,
        // Hovering answers "what is this?" without the teacher changing mode,
        // and works in the labels-hidden mode as the answer key.
        label: `${part.name} — ${part.note}`,
      };
    });
  }

  /**
   * Keeps a label on the stage.
   *
   * The natural place for a label is where the drawing's own name for the part
   * sat, but those drawings put long names hard against their own edges, where
   * a pill drawn around the text would hang off the side of the diagram. The
   * pill's size is estimated the same way `engine-annotate` estimates it, so
   * this clamps the shape that will actually be drawn.
   */
  private clampToStage(target: { x: number; y: number }, text: string): { x: number; y: number } {
    const halfWidth = (text.length * LABEL_FONT_SIZE * 0.56 + 16) / 2;
    const halfHeight = LABEL_BOX_HEIGHT / 2;
    return {
      x: Math.min(STAGE_WIDTH - halfWidth, Math.max(halfWidth, target.x)),
      y: Math.min(this.stageHeight - halfHeight, Math.max(halfHeight, target.y)),
    };
  }

  private labelSpecs(): LabelSpec[] {
    const state = this.getState();
    const visible = state.mode === 'all' ? this.config.parts : state.focused ? [state.focused] : [];

    return visible.map((part) => {
      const anchor = this.toStage(part.at);
      const wanted = part.labelAt ? this.toStage(part.labelAt) : { x: anchor.x, y: anchor.y - LABEL_BOX_HEIGHT * 1.5 };
      const target = this.clampToStage(wanted, part.name);
      return {
        id: part.id,
        anchor: { point: anchor },
        text: part.name,
        // + LABEL_BOX_HEIGHT: the layout settles a label one box height above
        // its target, so this cancels out and the label lands where asked.
        offset: { x: target.x - anchor.x, y: target.y - anchor.y + LABEL_BOX_HEIGHT },
        fontSize: LABEL_FONT_SIZE,
        // Plain dark text, not a pill: the pill's background is a theme
        // surface, which on this plate's light ground would be a dark box with
        // dark text in it. Ink on paper is also how these drawings were
        // labelled to begin with, so it looks like part of the diagram.
        variant: 'plain' as const,
        leader: true,
        color: this.config.labelColor ?? PLATE_INK,
      };
    });
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const anchors: Record<string, { position: { x: number; y: number } }> = {};
    for (const part of this.config.parts) anchors[`part:${part.id}`] = { position: this.toStage(part.at) };
    this.anchors.publishAll(anchors);

    return [
      group('anatomy-plate-layer', this.plateNodes()),
      group('anatomy-spotlight-layer', this.spotlight()),
      // Over the scrim, not under it: the blood keeps moving through the whole
      // organ while the spotlight says which part is being talked about, and a
      // circuit that faded out everywhere except one chamber would stop being
      // a circuit.
      group('anatomy-flow-layer', this.flow()),
      group('anatomy-markers', this.markers()),
      group('anatomy-labels', buildAnnotationScene({ labels: this.labelSpecs() }, this.anchors.getAll())),
    ];
  }
}

export { STAGE_WIDTH, LABEL_BOX_HEIGHT, LABEL_FONT_SIZE };
