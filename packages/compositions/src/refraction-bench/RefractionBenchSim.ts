import { type Vec2, normalize, vec2 } from '@sci/core-math';
import {
  CROWN_GLASS_CAUCHY,
  WATER_CAUCHY,
  REFRACTIVE_INDEX,
  type RefractiveBody,
  SPECTRUM,
  type TracedRay,
  apparentDepth,
  cauchyIndex,
  criticalAngle,
  refractedAngle,
  traceRayThroughBodies,
} from '@sci/engine-physics';
import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { RefractionBenchConfig, RefractionScene } from './config.js';

export const REFRACTION_STAGE = { viewBoxWidth: 520, viewBoxHeight: 300 };

const CENTRE = vec2(260, 150);
const RAY_LENGTH = 620;

const GLASS_FILL = 'var(--sci-glass)';
const RAY_STROKE = 'var(--sci-light-ray)';
const NORMAL_STROKE = 'var(--text-tertiary)';

export interface RefractionBenchState {
  readonly incidenceDeg: number;
  readonly refractedDeg: number | null;
  readonly criticalDeg: number | null;
  /** Angle the ray finally leaves the glass at, measured from that face's normal. */
  readonly emergenceDeg: number | null;
  readonly deviationDeg: number;
  readonly lateralShift: number;
  readonly totallyInternallyReflected: boolean;
  readonly apparentDepthValue: number;
}

function buildSchema(config: RefractionBenchConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {};
  if (config.incidence) {
    schema.incidence = {
      kind: 'number',
      label: 'Angle of incidence',
      unit: '°',
      min: config.incidence.min,
      max: config.incidence.max,
      step: config.incidence.step ?? 1,
      default: config.incidence.default,
    };
  }
  if (config.refractiveIndex) {
    schema.refractiveIndex = {
      kind: 'number',
      label: 'Refractive index',
      min: config.refractiveIndex.min,
      max: config.refractiveIndex.max,
      step: config.refractiveIndex.step ?? 0.01,
      default: config.refractiveIndex.default,
    };
  }
  if (config.apexAngle) {
    schema.apexAngle = {
      kind: 'number',
      label: 'Refracting angle of prism',
      unit: '°',
      min: config.apexAngle.min,
      max: config.apexAngle.max,
      step: config.apexAngle.step ?? 1,
      default: config.apexAngle.default,
    };
  }
  if (config.depth) {
    schema.depth = {
      kind: 'number',
      label: 'Real depth of the coin',
      min: config.depth.min,
      max: config.depth.max,
      step: config.depth.step ?? 2,
      default: config.depth.default,
    };
  }
  if (config.impactParameter) {
    schema.impactParameter = {
      kind: 'number',
      label: 'Where the ray strikes the drop',
      min: config.impactParameter.min,
      max: config.impactParameter.max,
      step: config.impactParameter.step ?? 0.02,
      default: config.impactParameter.default,
    };
  }
  if (config.allowRayFromDenser) {
    schema.fromDenser = {
      kind: 'boolean',
      label: 'Send the ray from inside the glass',
      default: false,
    };
  }
  return schema;
}

const PRISM_HEIGHT = 100;

function prismHalfBase(apexDeg: number): number {
  return PRISM_HEIGHT * Math.tan((apexDeg * Math.PI) / 360);
}

function midpoint(a: Vec2, b: Vec2): Vec2 {
  return vec2((a.x + b.x) / 2, (a.y + b.y) / 2);
}

/**
 * An isoceles prism of the given refracting angle, standing on its base and
 * entered at `entry` — the midpoint of its left-hand face. Vertices are
 * ordered apex, far base corner, near base corner, so that face 0→1 is the one
 * the light leaves by and face 0→2 the one it enters by.
 */
function uprightPrism(apexDeg: number, entry: Vec2): Vec2[] {
  const halfBase = prismHalfBase(apexDeg);
  const centreX = entry.x + halfBase / 2;
  return [
    vec2(centreX, entry.y - PRISM_HEIGHT / 2),
    vec2(centreX + halfBase, entry.y + PRISM_HEIGHT / 2),
    vec2(centreX - halfBase, entry.y + PRISM_HEIGHT / 2),
  ];
}

/** Midpoint of the face the light leaves a prism by — vertex 0 to vertex 1. */
const exitFace = (prism: readonly Vec2[]) => midpoint(prism[0] as Vec2, prism[1] as Vec2);

function rotateAbout(vertices: readonly Vec2[], pivot: Vec2, angleRad: number): Vec2[] {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return vertices.map((v) => {
    const dx = v.x - pivot.x;
    const dy = v.y - pivot.y;
    return vec2(pivot.x + dx * cos - dy * sin, pivot.y + dx * sin + dy * cos);
  });
}

/**
 * Where a horizontal beam meets the prism — which is also the point the prism
 * is turned about, so that changing the angle of incidence never slides the
 * beam off the face.
 *
 * High on the stage, because a prism deviates light *away from its apex* and
 * the apex is uppermost: the emergent beam always heads downwards, and needs
 * the room.
 */
const PRISM_PIVOT = vec2(198, 92);
const RECOMBINATION_PIVOT = vec2(150, 118);

/**
 * How far along the beam the second prism of the recombination scene stands.
 *
 * Wide, because the colours only separate as they *travel*: the angular spread
 * leaving the first prism is a couple of degrees, so setting the two prisms
 * against each other as the textbook figure draws them would put the entire
 * spectrum inside a single stroke width, and there would be nothing visibly
 * being put back together.
 */
const RECOMBINATION_GAP = 116;

/**
 * How far through the second prism the colours are drawn closing into one beam,
 * as a fraction of the chord they travel inside the glass.
 *
 * Inside it, near the far end — because that is where recombination actually
 * happens. The second prism bends every colour back by as much as the first
 * bent it apart, and the bending is done at the entry face, so the colours are
 * already converging as they cross the glass and are back on top of one another
 * before they reach the exit face. What leaves the prism is white, and drawing
 * the colours running on past the glass to meet in mid-air outside it says the
 * opposite: that the prism sent a spectrum out and the air finished the job.
 *
 * Short of 1 so the white beam has a little glass to cross, which is what makes
 * it read as leaving the prism white rather than turning white at the surface.
 */
const RECOMBINATION_MERGE_FRACTION = 0.72;

/** Refractive index of the glass averaged over the spectrum — what it does to white light overall. */
function meanSpectrumIndex(cauchy: { readonly a: number; readonly b: number }): number {
  return SPECTRUM.reduce((total, colour) => total + cauchyIndex(colour.wavelengthNm, cauchy.a, cauchy.b), 0) / SPECTRUM.length;
}

/**
 * How much wider than life the prism's spectrum is drawn. **This is the only
 * exaggeration in the refraction bench, and it applies only to the prism.**
 *
 * Dispersion is a small effect. Crown glass bends violet about 0.018 more
 * strongly than red, which through a 40° prism is well under a degree of
 * angular spread — a spectrum two or three pixels wide by the time it crosses
 * a 520-unit stage, or less than a pixel per colour. Every textbook drawing of
 * Fig 10.5 exaggerates it for exactly this reason, and a demonstration in
 * which the spectrum cannot be seen is not a demonstration.
 *
 * The scaling is applied about the *mean* index, so the beam as a whole is
 * deviated by precisely the angle real glass would deviate it, and only the
 * separation between the colours is stretched. The order — violet deviated
 * most, red least — and every angle the readouts report are untouched.
 *
 * A raindrop gets none of this: see `WATER_CAUCHY`.
 */
const DISPERSION_EXAGGERATION = 8;

/**
 * Index of a prism for one colour, with the spread widened enough to see.
 * Water is left alone: a raindrop's whole point is the *angle* the bow comes
 * back at, and stretching its dispersion would move the bow off 42°.
 */
function prismIndexFor(wavelengthNm: number): number {
  const mean = meanSpectrumIndex(CROWN_GLASS_CAUCHY);
  const actual = cauchyIndex(wavelengthNm, CROWN_GLASS_CAUCHY.a, CROWN_GLASS_CAUCHY.b);
  return mean + (actual - mean) * DISPERSION_EXAGGERATION;
}

/**
 * The rectangular slab of Activity 9.11, and where the ray is aimed at it.
 *
 * Tall and narrow, and struck well above centre, so that even a steeply
 * incident ray in a barely-refracting slab still crosses to the far face
 * rather than running out of glass and striking the base. Hitting the base
 * turns the demonstration into an internal reflection and makes the lateral
 * shift readout meaningless.
 */
const SLAB_VERTICES: Vec2[] = [vec2(205, 58), vec2(285, 58), vec2(285, 242), vec2(205, 242)];
const SLAB_ENTRY = vec2(205, 104);

/** Radius of the drawn raindrop. */
const DROP_RADIUS = 88;

/**
 * The denser medium of the flat-interface scene: a half-space, everything
 * below the boundary.
 *
 * Not a rectangle. A totally internally reflected ray has to go back down into
 * the water and stay there; given a rectangle it would reflect off the surface
 * and then refract straight out through the bottom of the tank, which is a
 * quite different picture.
 */
const INTERFACE_SURFACE_Y = 150;
const INTERFACE_BODY = { point: vec2(0, INTERFACE_SURFACE_Y), normal: vec2(0, -1) } as const;

/**
 * Walks back from a point on the glass to wherever the incoming ray crosses the
 * edge of the stage, so the beam is drawn arriving from off-scene rather than
 * starting in mid-air a fixed distance away.
 */
function backOffToStage(target: Vec2, direction: Vec2): Vec2 {
  const distances = [
    (target.x - 24) / direction.x,
    direction.y > 0 ? (target.y - 10) / direction.y : (target.y - (REFRACTION_STAGE.viewBoxHeight - 10)) / direction.y,
  ].filter((t) => Number.isFinite(t) && t > 0);
  const back = distances.length > 0 ? Math.min(...distances) : 200;
  return vec2(target.x - direction.x * back, target.y - direction.y * back);
}

/**
 * A beam of white light.
 *
 * White has to be drawn as a cased band rather than a plain stroke: a white
 * line is invisible on a light background and a pale one is invisible on a
 * dark one, whereas a white core inside a bordered casing reads on both.
 */
function whiteBeam(id: string, points: readonly Vec2[]): SceneNode[] {
  const plotted = points.map((p) => [p.x, p.y] as const);
  return [
    { type: 'polyline', id: `white-${id}-casing`, points: plotted, fill: 'none', stroke: 'var(--border-strong)', strokeWidth: 6 },
    { type: 'polyline', id: `white-${id}-core`, points: plotted, fill: 'none', stroke: 'var(--sci-white-light)', strokeWidth: 4 },
  ];
}

/**
 * Refraction bench template. A catalog entry names a `scene` and which
 * quantities the teacher may vary; the ray tracing all comes from
 * `traceRayThroughBody` in the optics engine.
 */
export class RefractionBenchSim extends SimulationEngine<ParamSchema, RefractionBenchState> {
  readonly config: RefractionBenchConfig;

  constructor(config: RefractionBenchConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;

    this.probes.register({
      id: 'refracted',
      label: 'Angle of refraction',
      unit: '°',
      format: (v: number | null) => (v === null ? 'total internal reflection' : v.toFixed(1)),
      read: (state) => state.refractedDeg,
    });
    this.probes.register({
      id: 'critical',
      label: 'Critical angle',
      unit: '°',
      format: (v: number | null) => (v === null ? 'none' : v.toFixed(1)),
      read: (state) => state.criticalDeg,
    });
    this.probes.register({
      id: 'emergence',
      label: 'Angle of emergence',
      unit: '°',
      format: (v: number | null) => (v === null ? 'no emergent ray' : v.toFixed(1)),
      read: (state) => state.emergenceDeg,
    });
    this.probes.register({
      id: 'deviation',
      label: 'Angle of deviation',
      unit: '°',
      format: (v: number) => v.toFixed(1),
      read: (state) => state.deviationDeg,
    });
    this.probes.register({
      id: 'lateralShift',
      label: 'Lateral displacement',
      format: (v: number) => v.toFixed(1),
      read: (state) => state.lateralShift,
    });
    this.probes.register({
      id: 'apparentDepth',
      label: 'Apparent depth',
      format: (v: number) => v.toFixed(1),
      read: (state) => state.apparentDepthValue,
    });
  }

  private get incidenceDeg(): number {
    return (this.params.getAll().incidence as number) ?? 35;
  }

  private get refractiveIndex(): number {
    return (this.params.getAll().refractiveIndex as number) ?? REFRACTIVE_INDEX.crownGlass;
  }

  private get apexDeg(): number {
    return (this.params.getAll().apexAngle as number) ?? 40;
  }

  private get fromDenser(): boolean {
    return (this.params.getAll().fromDenser as boolean) ?? false;
  }

  /**
   * The prism, turned so that the horizontal beam strikes its first face at
   * the angle of incidence the control asks for.
   *
   * Turning the prism rather than tilting the beam is how a prism is actually
   * used on a lab table, and it is also what keeps the picture readable: the
   * prism rotates about the very point the beam lands on, so the beam never
   * slides along the face or off it, and the incident white light stays put
   * while only the spectrum swings.
   */
  private prismBody(pivot: Vec2): Vec2[] {
    const apexRad = (this.apexDeg * Math.PI) / 180;
    const incidenceRad = (this.incidenceDeg * Math.PI) / 180;
    // Upright, the entry face's inward normal lies A/2 below the horizontal.
    // Turning the prism through i − A/2 puts it at i to the horizontal beam.
    return rotateAbout(uprightPrism(this.apexDeg, pivot), pivot, incidenceRad - apexRad / 2);
  }

  /**
   * The two prisms of Newton's recombination experiment (NCERT Fig 10.6).
   *
   * The second is the first turned *upside down* — a half turn, which sends
   * every face to a parallel one. That is the whole mechanism: each colour
   * meets the second prism at exactly the angles it left the first at, so the
   * second refraction undoes the first for every colour independently. The
   * pair behaves as a rectangular slab, and the spectrum closes back into white
   * light travelling parallel to the light that went in.
   *
   * Where the second prism *stands* is free — a translation changes no angle,
   * only whether the beam meets the glass at all. So it is put where the beam
   * actually is, one gap along the path traced at the glass's mean index.
   * Pinning it to a fixed spot instead leaves the light missing it over much of
   * the slider range, which is a broken demonstration rather than a result.
   */
  private recombinationPrisms(): { first: Vec2[]; second: Vec2[] } {
    const first = this.prismBody(RECOMBINATION_PIVOT);
    const { origin, direction } = this.incidentRay();
    const reference = traceRayThroughBodies(origin, direction, [{ vertices: first, refractiveIndex: meanSpectrumIndex(CROWN_GLASS_CAUCHY) }], {
      rayLength: RECOMBINATION_GAP,
    });

    const exit = reference.points[reference.points.length - 2] as Vec2;
    const tail = reference.points[reference.points.length - 1] as Vec2;
    // A ray that never got out of the first prism leaves nothing to aim at, so
    // fall back to the beam's own line rather than producing NaN geometry.
    const target = reference.exitDirection ? tail : vec2(exit.x + RECOMBINATION_GAP, exit.y);

    // A half turn about the point that carries the first prism's exit face
    // onto the beam: `2·centre − v`, with the centre chosen so the image of
    // that face midpoint lands on `target`.
    const hinge = exitFace(first);
    return { first, second: first.map((v) => vec2(target.x + hinge.x - v.x, target.y + hinge.y - v.y)) };
  }

  /**
   * The glass the ray has to get through, in the order it meets it. Only the
   * recombination scene has more than one piece.
   */
  private bodiesFor(scene: RefractionScene, refractiveIndex: number): RefractiveBody[] {
    switch (scene) {
      case 'interface':
      case 'apparent-depth':
        return [{ halfPlane: INTERFACE_BODY, refractiveIndex }];
      case 'slab':
        return [{ vertices: SLAB_VERTICES, refractiveIndex }];
      case 'raindrop':
        return [{ circle: { centre: CENTRE, radius: DROP_RADIUS }, refractiveIndex }];
      case 'recombination': {
        const { first, second } = this.recombinationPrisms();
        return [
          { vertices: first, refractiveIndex },
          { vertices: second, refractiveIndex },
        ];
      }
      default:
        return [{ vertices: this.prismBody(PRISM_PIVOT), refractiveIndex }];
    }
  }

  /**
   * Where the incident ray starts and which way it points.
   *
   * Angles are set from the *normal to the face the ray strikes*, which is what
   * the syllabus measures. Tilting the ray about the horizontal instead would
   * make the control agree with the formulae only where the entry face happens
   * to be vertical: on a prism the reading would be out by half the refracting
   * angle, so `D = i + e − A` would not hold against the number on the slider.
   */
  private incidentRay(): { origin: Vec2; direction: Vec2 } {
    const i = (this.incidenceDeg * Math.PI) / 180;
    const scene = this.config.scene;

    if (scene === 'interface' || scene === 'apparent-depth') {
      const hit = vec2(CENTRE.x, INTERFACE_SURFACE_Y);
      // The boundary is horizontal, so its normal is vertical and `i` is the
      // ray's tilt from vertical. Sent from inside, the ray travels *up* out of
      // the glass and starts below the surface — which is the only way to show
      // a critical angle at all.
      const direction = this.fromDenser ? vec2(Math.sin(i), -Math.cos(i)) : vec2(Math.sin(i), Math.cos(i));
      return { origin: backOffToStage(hit, direction), direction };
    }

    if (scene === 'raindrop') {
      // Sunlight arrives effectively parallel, so the ray is horizontal and
      // the only thing that varies is how far off centre it strikes.
      const impact = (this.params.getAll().impactParameter as number) ?? 0.7;
      return { origin: vec2(20, CENTRE.y - impact * DROP_RADIUS), direction: vec2(1, 0) };
    }

    if (scene === 'slab') {
      // The slab's entry face is vertical, so its normal is horizontal and the
      // angle of incidence is simply the ray's tilt from the horizontal.
      const direction = vec2(Math.cos(i), Math.sin(i));
      return { origin: backOffToStage(SLAB_ENTRY, direction), direction };
    }

    // Prisms are turned to meet a fixed horizontal beam rather than the other
    // way round — see `prismBody` — so the incident ray never moves.
    const pivot = scene === 'recombination' ? RECOMBINATION_PIVOT : PRISM_PIVOT;
    return { origin: vec2(20, pivot.y), direction: vec2(1, 0) };
  }

  /** True where white light has to be split into its colours to say anything useful. */
  private get disperses(): boolean {
    const scene = this.config.scene;
    return scene === 'dispersion' || scene === 'recombination' || scene === 'raindrop';
  }

  /** One traced path per wavelength for the dispersing scenes, otherwise a single ray. */
  private tracedRays(): { colour: string; trace: TracedRay }[] {
    const { origin, direction } = this.incidentRay();

    if (!this.disperses) {
      const bodies = this.bodiesFor(this.config.scene, this.refractiveIndex);
      return [{ colour: RAY_STROKE, trace: traceRayThroughBodies(origin, direction, bodies, { rayLength: RAY_LENGTH }) }];
    }

    return SPECTRUM.map((colour) => {
      // A raindrop is water, not glass, and needs water's own Cauchy
      // constants. Shifting the glass curve down to water's index instead
      // leaves the spread far too wide, which pushes violet past the drop's
      // critical angle so it takes an extra internal bounce and leaves at a
      // fixed angle regardless of where the ray struck.
      const index =
        this.config.scene === 'raindrop'
          ? cauchyIndex(colour.wavelengthNm, WATER_CAUCHY.a, WATER_CAUCHY.b)
          : prismIndexFor(colour.wavelengthNm);
      return {
        colour: colour.hex,
        trace: traceRayThroughBodies(origin, direction, this.bodiesFor(this.config.scene, index), {
          rayLength: RAY_LENGTH,
          // Follow the internally reflected ray — the one that comes back
          // towards an observer and makes a rainbow. See the option's note.
          internalReflectionsBeforeExit: this.config.scene === 'raindrop' ? 1 : 0,
        }),
      };
    });
  }

  protected onStep(): void {
    // Purely a function of the parameters — nothing evolves over time here.
    // The template still runs in the loop so controls stay live.
  }

  protected getState(): RefractionBenchState {
    const n = this.refractiveIndex;
    const outside = REFRACTIVE_INDEX.air;
    const n1 = this.fromDenser ? n : outside;
    const n2 = this.fromDenser ? outside : n;
    const theta = (this.incidenceDeg * Math.PI) / 180;

    const refracted = refractedAngle(theta, n1, n2);
    const critical = criticalAngle(n1, n2);
    const primary = this.tracedRays()[0]?.trace;

    return {
      incidenceDeg: this.incidenceDeg,
      refractedDeg: refracted === null ? null : (refracted * 180) / Math.PI,
      criticalDeg: critical === null ? null : (critical * 180) / Math.PI,
      emergenceDeg: primary?.emergenceRad == null ? null : (primary.emergenceRad * 180) / Math.PI,
      deviationDeg: primary ? (primary.deviationRad * 180) / Math.PI : 0,
      lateralShift: primary?.lateralShift ?? 0,
      totallyInternallyReflected: refracted === null,
      apparentDepthValue: apparentDepth((this.params.getAll().depth as number) ?? 60, n, outside),
    };
  }

  override describeState(): string {
    const state = this.getState();
    switch (this.config.scene) {
      case 'interface':
        return state.totallyInternallyReflected
          ? `${this.config.title}: past the critical angle — the light is totally internally reflected, none escapes.`
          : `${this.config.title}: ${state.incidenceDeg.toFixed(0)}° in, ${(state.refractedDeg ?? 0).toFixed(1)}° out.`;
      case 'slab':
        return `${this.config.title}: emerges parallel to the incident ray, shifted sideways by ${state.lateralShift.toFixed(1)}.`;
      case 'apparent-depth':
        return `${this.config.title}: the coin looks ${state.apparentDepthValue.toFixed(1)} deep instead of ${((this.params.getAll().depth as number) ?? 60).toFixed(0)}.`;
      case 'raindrop':
        return `${this.config.title}: each colour leaves the drop at its own angle — that is why a rainbow has bands.`;
      case 'dispersion':
        return `${this.config.title}: violet is deviated most, red least — that spread is the spectrum.`;
      case 'recombination':
        return `${this.config.title}: the second prism undoes the first exactly — the deviation is ${state.deviationDeg.toFixed(1)}°, and white light comes out.`;
      default:
        return `${this.config.title}: deviated by ${state.deviationDeg.toFixed(1)}°.`;
    }
  }

  /** The refracting body's outline. */
  private bodyArtwork(): SceneNode[] {
    const scene = this.config.scene;
    if (scene === 'interface' || scene === 'apparent-depth') {
      return [
        {
          type: 'rect',
          id: 'body-medium',
          x: 20,
          y: 150,
          width: 480,
          height: 142,
          fill: GLASS_FILL,
          stroke: 'var(--border-strong)',
          strokeWidth: 1.5,
          label: scene === 'apparent-depth' ? 'Water — the denser medium. Light slows down in here.' : 'Glass — the denser medium, refractive index set by the slider.',
        },
        {
          type: 'text',
          id: 'body-label-rarer',
          x: 40,
          y: 140,
          text: 'air',
          fontSize: 12,
          fill: 'var(--text-tertiary)',
          textAnchor: 'start',
        },
        {
          type: 'text',
          id: 'body-label-denser',
          x: 40,
          y: 172,
          text: scene === 'apparent-depth' ? 'water' : 'glass',
          fontSize: 12,
          fill: 'var(--text-secondary)',
          textAnchor: 'start',
        },
      ];
    }

    if (scene === 'raindrop') {
      return [
        {
          type: 'circle',
          id: 'body-drop',
          cx: CENTRE.x,
          cy: CENTRE.y,
          r: DROP_RADIUS,
          fill: GLASS_FILL,
          stroke: 'var(--border-strong)',
          strokeWidth: 1.5,
          label: 'A single spherical raindrop. Light refracts on the way in, reflects off the inside of the back, and refracts again on the way out.',
        },
        {
          type: 'text',
          id: 'body-drop-label',
          x: CENTRE.x,
          y: CENTRE.y + DROP_RADIUS + 20,
          text: 'a single raindrop',
          fontSize: 11,
          fill: 'var(--text-tertiary)',
          textAnchor: 'middle',
        },
      ];
    }

    const glass = (id: string, vertices: readonly Vec2[], label: string): SceneNode => ({
      type: 'polygon',
      id,
      points: vertices.map((v) => [v.x, v.y] as const),
      fill: GLASS_FILL,
      stroke: 'var(--border-strong)',
      strokeWidth: 1.5,
      label,
    });

    if (scene === 'recombination') {
      const { first, second } = this.recombinationPrisms();
      return [
        glass('body-outline', first, `The first prism: a ${this.apexDeg.toFixed(0)}° glass prism, which splits white light into its colours.`),
        glass('body-outline-2', second, 'The second prism, turned upside down. Its faces are parallel to the first’s, so it deviates every colour back by exactly as much.'),
        // Anchored to each prism's own apex, since the second one moves with
        // the beam.
        {
          type: 'text',
          id: 'body-label-first',
          x: first[0]?.x ?? CENTRE.x,
          y: (first[0]?.y ?? CENTRE.y) - 10,
          text: 'splits it',
          fontSize: 11,
          fill: 'var(--text-tertiary)',
          textAnchor: 'middle',
        },
        {
          type: 'text',
          id: 'body-label-second',
          x: second[0]?.x ?? CENTRE.x,
          y: (second[0]?.y ?? CENTRE.y) + 18,
          text: 'puts it back together',
          fontSize: 11,
          fill: 'var(--text-tertiary)',
          textAnchor: 'middle',
        },
      ];
    }

    return [
      glass(
        'body-outline',
        scene === 'slab' ? SLAB_VERTICES : this.prismBody(PRISM_PIVOT),
        scene === 'slab'
          ? 'A rectangular glass slab. Its two refracting faces are parallel, so the emergent ray comes out parallel to the incident one — only shifted sideways.'
          : `A glass prism with a refracting angle of ${this.apexDeg.toFixed(0)}°. Its two faces are not parallel, so the two refractions add instead of cancelling.`,
      ),
    ];
  }

  /** The dashed normal at the point of incidence, which the angles are measured from. */
  private normalLine(): SceneNode[] {
    const scene = this.config.scene;
    if (scene !== 'interface' && scene !== 'apparent-depth') return [];
    return [
      {
        type: 'line',
        id: 'normal-line',
        x1: CENTRE.x,
        y1: 70,
        x2: CENTRE.x,
        y2: 230,
        stroke: NORMAL_STROKE,
        strokeWidth: 1.2,
        strokeDasharray: '5 4',
        label: 'The normal — the line at right angles to the surface. Every angle in Snell’s law is measured from this, not from the surface.',
      },
      {
        type: 'text',
        id: 'normal-label',
        x: CENTRE.x + 6,
        y: 80,
        text: 'normal',
        fontSize: 11,
        fill: 'var(--text-tertiary)',
        textAnchor: 'start',
      },
      // Naming the reflected ray, so it is read as the demonstration rather
      // than as the beam having bounced off something by accident.
      ...(scene === 'interface' && this.fromDenser && this.getState().totallyInternallyReflected
        ? ([
            {
              type: 'text',
              id: 'tir-label',
              x: CENTRE.x + 40,
              y: INTERFACE_SURFACE_Y + 26,
              text: 'all of it reflected back in',
              fontSize: 11,
              fill: 'var(--sci-light-ray)',
              textAnchor: 'start',
            },
          ] as SceneNode[])
        : []),
    ];
  }

  /**
   * The measured quantities of Activity 9.11, drawn on the slab itself.
   *
   * A number in a side panel does not tell a student *what* was measured. The
   * two normals say the angles are taken from the perpendicular to each face;
   * the dashed line is where the ray would have gone had the glass not been
   * there, so the gap between it and the emergent ray is the lateral
   * displacement — a length you can see, not just read.
   */
  private slabAnnotations(): SceneNode[] {
    if (this.config.scene !== 'slab') return [];
    const trace = this.tracedRays()[0]?.trace;
    const entry = trace?.points[1];
    const exit = trace?.points[trace.points.length - 2];
    if (!trace || !entry || !exit || !trace.exitDirection || trace.points.length < 4) return [];

    const { direction } = this.incidentRay();
    const emergent = trace.exitDirection;

    // Both faces are vertical (see SLAB_VERTICES), so both normals are
    // horizontal — the same line the angles of incidence and emergence are
    // measured from.
    const normal = (id: string, at: Vec2, text: string): SceneNode[] => [
      {
        type: 'line',
        id,
        x1: at.x - 42,
        y1: at.y,
        x2: at.x + 42,
        y2: at.y,
        stroke: NORMAL_STROKE,
        strokeWidth: 1.2,
        strokeDasharray: '5 4',
        label: 'The normal to this face. Both angles at this surface are measured from it.',
      },
      { type: 'text', id: `${id}-text`, x: at.x - 46, y: at.y - 5, text, fontSize: 10, fill: 'var(--text-tertiary)', textAnchor: 'end' },
    ];

    // Where the ray would have arrived with no glass in the way.
    const run = REFRACTION_STAGE.viewBoxWidth + 40 - entry.x;
    const undeviatedEnd = vec2(entry.x + direction.x * run, entry.y + direction.y * run);

    // The displacement is the perpendicular gap between the emergent ray and
    // that line, and it is the same wherever along the ray it is measured.
    const marked = vec2(exit.x + emergent.x * 86, exit.y + emergent.y * 86);
    const along = (marked.x - entry.x) * direction.x + (marked.y - entry.y) * direction.y;
    const foot = vec2(entry.x + direction.x * along, entry.y + direction.y * along);
    const shift = trace.lateralShift;

    return [
      ...normal('slab-normal-entry', entry, 'normal'),
      ...normal('slab-normal-exit', exit, 'normal'),
      {
        type: 'line',
        id: 'slab-undeviated',
        x1: entry.x,
        y1: entry.y,
        x2: undeviatedEnd.x,
        y2: undeviatedEnd.y,
        stroke: 'var(--sci-light-ray)',
        strokeWidth: 1.2,
        strokeDasharray: '6 5',
        opacity: 0.5,
        label: 'Where the ray would have gone if the slab were not there. The emergent ray runs parallel to it, which is the whole result.',
      },
      // Below a couple of units there is nothing to point at, and a marker of
      // zero length pinned under the ray reads as a defect rather than as a
      // result. A ray along the normal is not displaced at all, and the readout
      // says so.
      ...(shift > 2
        ? ([
            {
              type: 'line',
              id: 'slab-shift-marker',
              x1: foot.x,
              y1: foot.y,
              x2: marked.x,
              y2: marked.y,
              stroke: 'var(--sci-positive-charge)',
              strokeWidth: 2,
              label: `Lateral displacement: ${shift.toFixed(1)} units. The emergent ray is parallel to the incident ray but pushed sideways by this much.`,
            },
            {
              type: 'text',
              id: 'slab-shift-label',
              x: Math.min(marked.x + 10, REFRACTION_STAGE.viewBoxWidth - 112),
              y: (foot.y + marked.y) / 2 + 4,
              text: 'lateral displacement',
              fontSize: 10,
              fill: 'var(--text-secondary)',
              textAnchor: 'start',
            },
          ] as SceneNode[])
        : []),
      { type: 'text', id: 'slab-angle-i', x: entry.x - 12, y: entry.y - 12, text: 'i', fontSize: 12, fontWeight: 700, fill: 'var(--text-secondary)', textAnchor: 'middle' },
      { type: 'text', id: 'slab-angle-r', x: entry.x + 16, y: entry.y + 16, text: 'r', fontSize: 12, fontWeight: 700, fill: 'var(--text-secondary)', textAnchor: 'middle' },
      { type: 'text', id: 'slab-angle-e', x: exit.x + 16, y: exit.y - 10, text: 'e', fontSize: 12, fontWeight: 700, fill: 'var(--text-secondary)', textAnchor: 'middle' },
    ];
  }

  /** Real and apparent positions of the coin, for the apparent-depth scene. */
  private coinArtwork(): SceneNode[] {
    if (this.config.scene !== 'apparent-depth') return [];
    const depth = (this.params.getAll().depth as number) ?? 60;
    const apparent = this.getState().apparentDepthValue;
    const surfaceY = 150;
    return [
      { type: 'ellipse', id: 'coin-real', cx: CENTRE.x, cy: surfaceY + depth, rx: 16, ry: 4.5, fill: 'var(--sci-positive-charge)' },
      {
        type: 'text',
        id: 'coin-real-label',
        x: CENTRE.x + 24,
        y: surfaceY + depth + 4,
        text: 'where the coin is',
        fontSize: 11,
        fill: 'var(--text-secondary)',
        textAnchor: 'start',
      },
      {
        type: 'ellipse',
        id: 'coin-apparent',
        cx: CENTRE.x,
        cy: surfaceY + apparent,
        rx: 16,
        ry: 4.5,
        fill: 'none',
        stroke: 'var(--sci-positive-charge)',
        strokeWidth: 1.5,
        strokeDasharray: '4 3',
      },
      {
        type: 'text',
        id: 'coin-apparent-label',
        x: CENTRE.x + 24,
        y: surfaceY + apparent + 4,
        text: 'where it appears',
        fontSize: 11,
        fill: 'var(--text-tertiary)',
        textAnchor: 'start',
      },
    ];
  }

  /**
   * Where the colours are drawn coming back together, and which way the
   * recombined beam goes.
   *
   * Every colour leaves the second prism travelling parallel to the light that
   * went in — that part is exact, and `deviation` reads 0.00° for each of them
   * separately. What they do *not* do, traced as seven infinitely thin rays, is
   * meet at a point: they leave spread out along the exit face, so a literal
   * drawing is seven parallel lines, which is a spectrum rather than white
   * light.
   *
   * Real recombination works because the beam has width. Each colour emerges as
   * a band, the bands overlap, and the overlap is white — which is what
   * Newton saw and what the textbook figure draws as a convergence.
   *
   * Where that convergence is drawn is the whole claim of the figure, so it is
   * drawn where it happens: **inside the second prism, before the exit face.**
   * All of the bending is done as the light enters the glass, and the second
   * prism bends each colour back by as much as the first one bent it apart, so
   * the colours close on each other over the chord they travel through the
   * glass and are back together by the time they reach the far side. Only white
   * light leaves the prism. Running the colours out into the air beyond it and
   * meeting them there would say a spectrum came out of the prism and turned
   * white on its own in mid-air.
   */
  private mergePoint(traces: readonly { trace: TracedRay }[]): { merge: Vec2; exit: Vec2; heading: Vec2 } | null {
    const legs = traces
      .map(({ trace }) => ({
        // The chord across the second prism: in at one face, out at the other.
        entry: trace.points[trace.points.length - 3],
        exit: trace.points[trace.points.length - 2],
        direction: trace.exitDirection,
      }))
      .filter((e): e is { entry: Vec2; exit: Vec2; direction: Vec2 } => e.entry !== undefined && e.exit !== undefined && e.direction !== null);
    if (legs.length === 0) return null;

    const mean = (pick: (e: { entry: Vec2; exit: Vec2; direction: Vec2 }) => number) => legs.reduce((sum, e) => sum + pick(e), 0) / legs.length;
    const entry = vec2(mean((e) => e.entry.x), mean((e) => e.entry.y));
    const exit = vec2(mean((e) => e.exit.x), mean((e) => e.exit.y));
    const heading = normalize(vec2(mean((e) => e.direction.x), mean((e) => e.direction.y)));

    return {
      merge: vec2(entry.x + (exit.x - entry.x) * RECOMBINATION_MERGE_FRACTION, entry.y + (exit.y - entry.y) * RECOMBINATION_MERGE_FRACTION),
      exit,
      heading,
    };
  }

  /**
   * The stretches of the path where the light is still white — before it is
   * split, and after it has been put back together.
   *
   * Drawing all seven colours over those stretches would stack them on top of
   * one another and leave the white light of the demonstration looking like
   * whichever colour happened to be painted last. That is exactly backwards:
   * the point of both figures is that the light going in, and the light coming
   * out of the second prism, is white.
   */
  private whiteBeams(traces: readonly { trace: TracedRay }[]): SceneNode[] {
    if (!this.disperses) return [];
    const nodes: SceneNode[] = [];

    const first = traces[0]?.trace.points ?? [];
    if (first.length >= 2) {
      nodes.push(...whiteBeam('incident', [first[0] as Vec2, first[1] as Vec2]));
    }

    if (this.config.scene === 'recombination') {
      // Every colour leaves the second prism parallel to the light that went
      // in and within a pixel or so of every other colour, so they superpose
      // into a single white beam. Averaging them is drawing that superposition,
      // not hiding a spread: `deviation` reads ~0° for each colour separately.
      const merged = this.mergePoint(traces);
      if (merged) {
        const { merge, exit, heading } = merged;
        // Three points, because the beam is white for the last of its way
        // through the glass and then bends as it leaves: from where the colours
        // met, on to the exit face, and out along the emergent direction. The
        // kink at the face is the refraction, and drawing the white beam
        // starting inside the prism is the claim that white is what comes out
        // of it.
        const away = vec2(exit.x + heading.x * RAY_LENGTH, exit.y + heading.y * RAY_LENGTH);
        nodes.push(...whiteBeam('emergent', [merge, exit, away]), {
          type: 'text',
          id: 'emergent-label',
          x: Math.min(exit.x + 92, REFRACTION_STAGE.viewBoxWidth - 8),
          y: exit.y + heading.y * 92 - 12,
          text: 'white light again',
          fontSize: 11,
          fill: 'var(--text-secondary)',
          textAnchor: 'middle',
        });
      }
    }
    return nodes;
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const traces = this.tracedRays();
    // Where a white beam is drawn instead, the coloured path is trimmed back so
    // the two do not overlap: the colours exist only between the two prisms.
    const from = this.disperses ? 1 : 0;
    const trimTail = this.config.scene === 'recombination';

    const colourNames = SPECTRUM.map((c) => c.name);
    const reflectedBack = this.config.scene === 'interface' && this.getState().totallyInternallyReflected;
    // Where the white beam picks up, so the colours can be drawn *into* it.
    const merge = trimTail ? this.mergePoint(traces) : null;

    const rays: SceneNode[] = traces.map(({ colour, trace }, index) => {
      // Trimmed back to where it entered the second prism: past that point the
      // beam is white, and the white beam is drawn over the rest. A ray that
      // never escaped the glass has no tail to trim.
      const to = trimTail && trace.exitDirection ? Math.max(from + 2, trace.points.length - 2) : trace.points.length;
      const points = trace.points.slice(from, to).map((p) => [p.x, p.y] as const);
      // Then on to the point inside the glass where they all meet, so the fan
      // is seen closing rather than simply stopping. They really do converge —
      // the spread is tens of units entering the second prism and under one
      // leaving it — but ending them a pixel apart hides that.
      if (merge) points.push([merge.merge.x, merge.merge.y] as const);
      return {
        type: 'polyline',
        id: `ray-${index}`,
        points,
        fill: 'none',
        stroke: colour,
        strokeWidth: this.disperses ? 1.8 : 2.2,
        label: this.disperses
          ? `The ${colourNames[index] ?? 'coloured'} ray. Every colour follows the same law — they differ only in refractive index, and so in how far they are bent.`
          : reflectedBack
            ? 'Past the critical angle Snell’s law has no solution, so there is no refracted ray at all: every bit of the light is reflected back into the denser medium, at the same angle it arrived.'
            : 'The light ray. It bends towards the normal on entering the denser medium and away from it on leaving.',
      };
    });

    this.anchors.publishAll({ incidencePoint: { position: CENTRE } });

    return [
      group('refraction-body', this.bodyArtwork()),
      group('refraction-normal', [...this.normalLine(), ...this.slabAnnotations()]),
      group('refraction-white', this.whiteBeams(traces)),
      group('refraction-rays', rays),
      group('refraction-coin', this.coinArtwork()),
    ];
  }
}
