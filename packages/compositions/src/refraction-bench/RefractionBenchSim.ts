import { type Vec2, vec2 } from '@sci/core-math';
import {
  CROWN_GLASS_CAUCHY,
  WATER_CAUCHY,
  REFRACTIVE_INDEX,
  type RefractiveBody,
  SPECTRUM,
  apparentDepth,
  cauchyIndex,
  criticalAngle,
  refractedAngle,
  traceRayThroughBody,
} from '@sci/engine-physics';
import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { RefractionBenchConfig, RefractionScene } from './config.js';

export const REFRACTION_STAGE = { viewBoxWidth: 520, viewBoxHeight: 300 };

const CENTRE = vec2(260, 150);
const RAY_LENGTH = 620;

const GLASS_FILL = 'var(--sci-glass, #cfe3f7)';
const RAY_STROKE = 'var(--sci-light-ray)';
const NORMAL_STROKE = 'var(--text-tertiary)';

export interface RefractionBenchState {
  readonly incidenceDeg: number;
  readonly refractedDeg: number | null;
  readonly criticalDeg: number | null;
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

/** An isoceles prism of the given apex angle, standing on a horizontal base. */
function prismVertices(apexDeg: number): Vec2[] {
  const height = 100;
  const halfBase = height * Math.tan((apexDeg * Math.PI) / 360);
  const apexY = CENTRE.y - height / 2;
  const baseY = CENTRE.y + height / 2;
  return [vec2(CENTRE.x, apexY), vec2(CENTRE.x + halfBase, baseY), vec2(CENTRE.x - halfBase, baseY)];
}

const SLAB_VERTICES: Vec2[] = [vec2(200, 85), vec2(320, 85), vec2(320, 215), vec2(200, 215)];

/** Radius of the drawn raindrop, and how finely its circle is approximated. */
const DROP = { radius: 88, sides: 72 };

/**
 * A regular polygon standing in for a spherical raindrop. The tracer works on
 * polygons; 72 sides puts each facet under 5 degrees, which lands the emergent
 * ray within a fraction of a degree of the true circle — close enough that the
 * rainbow angle comes out right without a separate circle intersection path.
 */
function dropVertices(): Vec2[] {
  const points: Vec2[] = [];
  for (let i = 0; i < DROP.sides; i++) {
    const angle = (i / DROP.sides) * Math.PI * 2;
    points.push(vec2(CENTRE.x + Math.cos(angle) * DROP.radius, CENTRE.y + Math.sin(angle) * DROP.radius));
  }
  return points;
}

/** The denser medium of the flat-interface scene: everything below the boundary. */
const INTERFACE_VERTICES: Vec2[] = [vec2(20, 150), vec2(500, 150), vec2(500, 292), vec2(20, 292)];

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
      id: 'deviation',
      label: 'Angle of deviation',
      unit: '°',
      format: (v: number) => v.toFixed(1),
      read: (state) => state.deviationDeg,
    });
    this.probes.register({
      id: 'lateralShift',
      label: 'Lateral shift',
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

  private bodyFor(scene: RefractionScene, refractiveIndex: number): RefractiveBody {
    switch (scene) {
      case 'interface':
        return { vertices: INTERFACE_VERTICES, refractiveIndex };
      case 'slab':
        return { vertices: SLAB_VERTICES, refractiveIndex };
      case 'apparent-depth':
        return { vertices: INTERFACE_VERTICES, refractiveIndex };
      case 'raindrop':
        return { vertices: dropVertices(), refractiveIndex };
      default:
        return { vertices: prismVertices(this.apexDeg), refractiveIndex };
    }
  }

  /**
   * Where the incident ray starts and which way it points.
   *
   * Angles are set from the *normal*, which is what the syllabus measures, so
   * the control reads the same as the quantity in the formula rather than as
   * a screen angle.
   */
  private incidentRay(): { origin: Vec2; direction: Vec2 } {
    const theta = (this.incidenceDeg * Math.PI) / 180;
    if (this.config.scene === 'interface' || this.config.scene === 'apparent-depth') {
      const hit = vec2(CENTRE.x, 150);
      if (this.fromDenser) {
        // Travelling up out of the glass: normal is vertical, so the ray makes
        // `theta` with it on the way up.
        const direction = vec2(Math.sin(theta), -Math.cos(theta));
        return { origin: vec2(hit.x - direction.x * 150, hit.y - direction.y * 150), direction };
      }
      const direction = vec2(Math.sin(theta), Math.cos(theta));
      return { origin: vec2(hit.x - direction.x * 170, hit.y - direction.y * 170), direction };
    }

    if (this.config.scene === 'raindrop') {
      // Sunlight arrives effectively parallel, so the ray is horizontal and
      // the only thing that varies is how far off centre it strikes.
      const impact = (this.params.getAll().impactParameter as number) ?? 0.7;
      return { origin: vec2(20, CENTRE.y - impact * DROP.radius), direction: vec2(1, 0) };
    }

    // Slab and prism faces are vertical-ish, so the ray runs left to right and
    // the incidence angle tilts it about the horizontal.
    const direction = vec2(Math.cos(theta - Math.PI / 6), Math.sin(theta - Math.PI / 6));
    return { origin: vec2(30, CENTRE.y - direction.y * 200 - 20), direction };
  }

  /** One traced path per wavelength for the dispersing scenes, otherwise a single ray. */
  private tracedRays(): { colour: string; trace: ReturnType<typeof traceRayThroughBody> }[] {
    const { origin, direction } = this.incidentRay();
    const disperses = this.config.scene === 'dispersion' || this.config.scene === 'recombination' || this.config.scene === 'raindrop';

    if (!disperses) {
      const body = this.bodyFor(this.config.scene, this.refractiveIndex);
      return [{ colour: RAY_STROKE, trace: traceRayThroughBody(origin, direction, body, { rayLength: RAY_LENGTH }) }];
    }

    return SPECTRUM.map((colour) => {
      // A raindrop is water, not glass, and needs water's own Cauchy
      // constants. Shifting the glass curve down to water's index instead
      // leaves the spread far too wide, which pushes violet past the drop's
      // critical angle so it takes an extra internal bounce and leaves at a
      // fixed angle regardless of where the ray struck.
      const cauchy = this.config.scene === 'raindrop' ? WATER_CAUCHY : CROWN_GLASS_CAUCHY;
      const index = cauchyIndex(colour.wavelengthNm, cauchy.a, cauchy.b);
      const body = this.bodyFor(this.config.scene === 'raindrop' ? 'raindrop' : 'prism', index);
      return {
        colour: colour.hex,
        trace: traceRayThroughBody(origin, direction, body, {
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
      case 'recombination':
        return `${this.config.title}: violet is deviated most, red least — that spread is the spectrum.`;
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
          r: DROP.radius,
          fill: GLASS_FILL,
          stroke: 'var(--border-strong)',
          strokeWidth: 1.5,
        },
        {
          type: 'text',
          id: 'body-drop-label',
          x: CENTRE.x,
          y: CENTRE.y + DROP.radius + 20,
          text: 'a single raindrop',
          fontSize: 11,
          fill: 'var(--text-tertiary)',
          textAnchor: 'middle',
        },
      ];
    }

    const vertices = scene === 'slab' ? SLAB_VERTICES : prismVertices(this.apexDeg);
    const nodes: SceneNode[] = [
      {
        type: 'polygon',
        id: 'body-outline',
        points: vertices.map((v) => [v.x, v.y] as const),
        fill: GLASS_FILL,
        stroke: 'var(--border-strong)',
        strokeWidth: 1.5,
      },
    ];
    if (scene === 'recombination') {
      // The second prism, inverted, that puts the spectrum back together.
      const mirrored = prismVertices(this.apexDeg).map((v) => vec2(v.x + 150, 2 * CENTRE.y - v.y));
      nodes.push({
        type: 'polygon',
        id: 'body-outline-2',
        points: mirrored.map((v) => [v.x, v.y] as const),
        fill: GLASS_FILL,
        stroke: 'var(--border-strong)',
        strokeWidth: 1.5,
      });
    }
    return nodes;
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

  getScene(_alpha: number): readonly SceneNode[] {
    const rays: SceneNode[] = this.tracedRays().map(({ colour, trace }, index) => ({
      type: 'polyline',
      id: `ray-${index}`,
      points: trace.points.map((p) => [p.x, p.y] as const),
      fill: 'none',
      stroke: colour,
      strokeWidth: this.config.scene === 'dispersion' || this.config.scene === 'recombination' ? 1.8 : 2.2,
    }));

    this.anchors.publishAll({ incidencePoint: { position: CENTRE } });

    return [
      group('refraction-body', this.bodyArtwork()),
      group('refraction-normal', this.normalLine()),
      group('refraction-rays', rays),
      group('refraction-coin', this.coinArtwork()),
    ];
  }
}
