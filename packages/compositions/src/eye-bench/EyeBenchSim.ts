import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { EyeBenchConfig, EyeCondition } from './config.js';

export const EYE_STAGE = { viewBoxWidth: 560, viewBoxHeight: 300 };

/** Where the eye sits on the stage, and how big it is drawn. */
const EYE = { lensX: 380, centreY: 150, radius: 74 };

/**
 * Distance from the eye lens to the retina, in centimetres, for each
 * condition. A normal eye is about 2.5 cm; the two common defects are, at
 * root, an eyeball of the wrong length for its lens.
 */
const RETINA_DISTANCE_CM: Record<EyeCondition, number> = {
  normal: 2.5,
  myopia: 2.75, // eyeball too long — distant images fall short of the retina
  hypermetropia: 2.3, // eyeball too short — near images would fall behind it
  presbyopia: 2.5, // normal length; the lens has simply lost its range
};

/**
 * Power of a fully relaxed eye lens, in dioptres — a property of the *lens*,
 * and the same in every one of these eyes.
 *
 * This must not be derived from the retina distance. Setting the relaxed power
 * to 1/(retina distance) would make every eye focus infinity exactly onto its
 * own retina by construction, so no eye could ever be short-sighted: the
 * defect would be defined away. A myopic eye's trouble is precisely that its
 * normal lens is too powerful for its over-long eyeball, and a lens cannot
 * relax below its relaxed state to compensate.
 *
 * 40 D focuses infinity at 2.5 cm, the normal eyeball length, which is what
 * makes `normal` come out emmetropic and the other two come out defective.
 */
const RELAXED_LENS_POWER_D = 40;

/** How much the eye can add to its own lens power by accommodating, in dioptres. */
const ACCOMMODATION_RANGE: Record<EyeCondition, number> = {
  normal: 4,
  myopia: 4,
  hypermetropia: 4,
  presbyopia: 1, // the whole defect: the ciliary muscle can no longer do much
};

/** Screen units per centimetre of image distance, exaggerated so the miss is visible. */
const CM_TO_PX = 90;

export interface EyeBenchState {
  readonly objectDistanceCm: number;
  readonly requiredPowerD: number;
  readonly availablePowerD: number;
  readonly imageDistanceCm: number;
  readonly retinaDistanceCm: number;
  readonly focusErrorCm: number;
  readonly focused: boolean;
}

function buildSchema(config: EyeBenchConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {
    objectDistance: {
      kind: 'number',
      label: 'Distance of the object',
      unit: 'cm',
      min: config.objectDistance?.min ?? 10,
      max: config.objectDistance?.max ?? 600,
      step: config.objectDistance?.step ?? 5,
      default: config.objectDistance?.default ?? 200,
    },
  };
  if (config.correctionPower) {
    schema.correctionPower = {
      kind: 'number',
      label: 'Spectacle lens power',
      unit: 'D',
      min: config.correctionPower.min,
      max: config.correctionPower.max,
      step: config.correctionPower.step ?? 0.25,
      default: config.correctionPower.default,
    };
  }
  return schema;
}

/**
 * Eye bench template: the eye as a lens of variable power focusing onto a
 * retina at a fixed distance. Whether an image lands *on* the retina is the
 * single quantity every Ch 10 vision entry is about.
 */
export class EyeBenchSim extends SimulationEngine<ParamSchema, EyeBenchState> {
  readonly config: EyeBenchConfig;

  constructor(config: EyeBenchConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;

    this.probes.register({
      id: 'focusError',
      label: 'Image lands off the retina by',
      unit: 'cm',
      format: (v: number) => Math.abs(v).toFixed(3),
      read: (state) => state.focusErrorCm,
    });
    this.probes.register({
      id: 'requiredPower',
      label: 'Power needed',
      unit: 'D',
      format: (v: number) => v.toFixed(2),
      read: (state) => state.requiredPowerD,
    });
    this.probes.register({
      id: 'availablePower',
      label: 'Power available',
      unit: 'D',
      format: (v: number) => v.toFixed(2),
      read: (state) => state.availablePowerD,
    });
    this.probes.register({
      id: 'focused',
      label: 'Sharp image?',
      format: (v: boolean) => (v ? 'yes — in focus' : 'no — blurred'),
      read: (state) => state.focused,
    });
  }

  private get objectDistanceCm(): number {
    return (this.params.getAll().objectDistance as number) ?? 200;
  }

  private get correctionPowerD(): number {
    return (this.params.getAll().correctionPower as number) ?? 0;
  }

  private get retinaDistanceCm(): number {
    return RETINA_DISTANCE_CM[this.config.condition];
  }

  /**
   * The eye's own lens power, in dioptres.
   *
   * A relaxed eye is focused on infinity, needing 1/retinaDistance. It can add
   * up to `ACCOMMODATION_RANGE` more by tightening the ciliary muscle — which
   * is exactly what accommodation is, and what fails in presbyopia.
   */
  private eyePowerRange(): { relaxed: number; maximum: number } {
    const relaxed = RELAXED_LENS_POWER_D;
    const canAccommodate = this.config.allowAccommodation !== false;
    return { relaxed, maximum: relaxed + (canAccommodate ? ACCOMMODATION_RANGE[this.config.condition] : 0) };
  }

  protected onStep(): void {
    // Purely a function of the parameters.
  }

  protected getState(): EyeBenchState {
    const u = this.objectDistanceCm / 100; // metres, positive distance in front
    const retinaM = this.retinaDistanceCm / 100;

    // For a sharp image on the retina: 1/v - 1/u = 1/f, with v = retina
    // distance and u negative by the sign convention. In powers, that is
    // simply P = 1/v + 1/u for the magnitudes involved here.
    const requiredPower = 1 / retinaM + 1 / u;

    const { relaxed, maximum } = this.eyePowerRange();
    // The eye uses as little accommodation as it can, and never more than it has.
    const eyePower = Math.min(maximum, Math.max(relaxed, requiredPower - this.correctionPowerD));
    const totalPower = eyePower + this.correctionPowerD;

    // Where the image actually forms, from 1/v = P - 1/u.
    const inverseV = totalPower - 1 / u;
    const imageDistanceCm = Math.abs(inverseV) < 1e-9 ? Number.POSITIVE_INFINITY : (1 / inverseV) * 100;
    const focusError = Number.isFinite(imageDistanceCm) ? imageDistanceCm - this.retinaDistanceCm : Number.POSITIVE_INFINITY;

    return {
      objectDistanceCm: this.objectDistanceCm,
      requiredPowerD: requiredPower,
      availablePowerD: totalPower,
      imageDistanceCm,
      retinaDistanceCm: this.retinaDistanceCm,
      focusErrorCm: focusError,
      // A tenth of a millimetre of retina is about the limit of what reads as sharp.
      focused: Number.isFinite(focusError) && Math.abs(focusError) < 0.01,
    };
  }

  override describeState(): string {
    const state = this.getState();
    if (state.focused) return `${this.config.title}: the image falls on the retina — the object is seen sharply.`;
    const where = state.focusErrorCm < 0 ? 'in front of' : 'behind';
    return `${this.config.title}: the image falls ${Math.abs(state.focusErrorCm).toFixed(3)} cm ${where} the retina, so it looks blurred.`;
  }

  /** The eyeball, with the parts the syllabus names. */
  private anatomy(): SceneNode[] {
    if (this.config.showAnatomy === false) return [];
    const { lensX, centreY, radius } = EYE;
    const nodes: SceneNode[] = [
      { type: 'circle', id: 'eye-ball', cx: lensX + radius * 0.55, cy: centreY, r: radius, fill: 'var(--surface-raised)', stroke: 'var(--border-strong)', strokeWidth: 2 },
      // Cornea: the bulge at the front.
      {
        type: 'path',
        id: 'eye-cornea',
        d: `M ${lensX - 6} ${centreY - 34} Q ${lensX - 30} ${centreY} ${lensX - 6} ${centreY + 34}`,
        stroke: 'var(--sci-conductor)',
        strokeWidth: 2.5,
        fill: 'none',
      },
      // Crystalline lens.
      {
        type: 'ellipse',
        id: 'eye-lens',
        cx: lensX,
        cy: centreY,
        rx: 9,
        ry: 30,
        fill: 'var(--sci-glass, #cfe3f7)',
        stroke: 'var(--border-strong)',
        strokeWidth: 1.5,
      },
      // Iris, above and below the pupil.
      { type: 'line', id: 'eye-iris-top', x1: lensX - 4, y1: centreY - 44, x2: lensX - 4, y2: centreY - 30, stroke: 'var(--sci-conductor)', strokeWidth: 4 },
      { type: 'line', id: 'eye-iris-bottom', x1: lensX - 4, y1: centreY + 30, x2: lensX - 4, y2: centreY + 44, stroke: 'var(--sci-conductor)', strokeWidth: 4 },
      // Retina: the back inner surface.
      {
        type: 'path',
        id: 'eye-retina',
        d: `M ${lensX + this.retinaDistanceCm * CM_TO_PX} ${centreY - 52} Q ${lensX + this.retinaDistanceCm * CM_TO_PX + 22} ${centreY} ${lensX + this.retinaDistanceCm * CM_TO_PX} ${centreY + 52}`,
        stroke: 'var(--sci-positive-charge)',
        strokeWidth: 3,
        fill: 'none',
      },
      { type: 'line', id: 'eye-optic-nerve', x1: lensX + radius * 1.55, y1: centreY + 26, x2: lensX + radius * 1.9, y2: centreY + 46, stroke: 'var(--sci-conductor)', strokeWidth: 5 },
    ];

    const label = (id: string, x: number, y: number, text: string, anchor: 'start' | 'middle' | 'end' = 'middle'): SceneNode => ({
      type: 'text',
      id,
      x,
      y,
      text,
      fontSize: 10.5,
      fill: 'var(--text-tertiary)',
      textAnchor: anchor,
    });

    nodes.push(
      label('label-cornea', lensX - 34, centreY - 44, 'cornea', 'end'),
      label('label-lens', lensX, centreY - 56, 'lens'),
      label('label-iris', lensX - 12, centreY + 60, 'iris', 'end'),
      label('label-retina', lensX + this.retinaDistanceCm * CM_TO_PX + 30, centreY - 58, 'retina', 'start'),
      label('label-optic-nerve', lensX + radius * 1.95, centreY + 56, 'optic nerve', 'start'),
    );
    return nodes;
  }

  /**
   * Two rays from the top of the object, converging where the image forms.
   * Whether that point is on the retina is the whole demonstration, so the
   * rays are drawn to their actual crossing rather than forced onto it.
   */
  private rays(): SceneNode[] {
    const state = this.getState();
    const { lensX, centreY } = EYE;
    const objectX = 40;
    const objectTop = centreY - 46;

    const imagePx = Number.isFinite(state.imageDistanceCm) ? state.imageDistanceCm * CM_TO_PX : 4000;
    const focusX = lensX + imagePx;
    const focusY = centreY + 20;

    const nodes: SceneNode[] = [
      // The object being looked at.
      { type: 'line', id: 'object-body', x1: objectX, y1: centreY, x2: objectX, y2: objectTop, stroke: 'var(--sci-positive-charge)', strokeWidth: 3 },
      {
        type: 'polygon',
        id: 'object-head',
        points: [
          [objectX, objectTop - 8],
          [objectX - 5, objectTop + 2],
          [objectX + 5, objectTop + 2],
        ],
        fill: 'var(--sci-positive-charge)',
      },
      {
        type: 'text',
        id: 'object-label',
        x: objectX,
        y: centreY + 18,
        text: `${state.objectDistanceCm.toFixed(0)} cm away`,
        fontSize: 10.5,
        fill: 'var(--text-tertiary)',
        textAnchor: 'middle',
      },
    ];

    for (const [index, offset] of [-18, 18].entries()) {
      nodes.push({
        type: 'polyline',
        id: `ray-${index}`,
        points: [
          [objectX, objectTop],
          [lensX, centreY + offset],
          [Math.min(focusX, EYE_STAGE.viewBoxWidth + 40), focusY],
        ],
        fill: 'none',
        stroke: 'var(--sci-light-ray)',
        strokeWidth: 2,
      });
    }

    // Mark where the image actually lands.
    if (Number.isFinite(state.imageDistanceCm) && focusX < EYE_STAGE.viewBoxWidth + 40) {
      nodes.push({
        type: 'circle',
        id: 'focus-point',
        cx: focusX,
        cy: focusY,
        r: state.focused ? 4 : 6,
        fill: state.focused ? 'var(--sci-success)' : 'var(--sci-danger)',
        opacity: state.focused ? 1 : 0.75,
      });
    }
    return nodes;
  }

  /** The spectacle lens, drawn in front of the eye when one is prescribed. */
  private spectacles(): SceneNode[] {
    if (!this.config.correctionPower) return [];
    const power = this.correctionPowerD;
    if (Math.abs(power) < 0.01) return [];
    const x = EYE.lensX - 108;
    const converging = power > 0;
    const halfHeight = 44;
    // Convex lenses are drawn bulging outwards, concave ones waisted inwards.
    const bulge = converging ? 11 : -11;
    return [
      {
        type: 'path',
        id: 'spectacle-lens',
        d: `M ${x} ${EYE.centreY - halfHeight} Q ${x + bulge} ${EYE.centreY} ${x} ${EYE.centreY + halfHeight} Q ${x - bulge} ${EYE.centreY} ${x} ${EYE.centreY - halfHeight} Z`,
        fill: 'var(--sci-glass, #cfe3f7)',
        stroke: 'var(--border-strong)',
        strokeWidth: 1.5,
      },
      {
        type: 'text',
        id: 'spectacle-label',
        x,
        y: EYE.centreY + halfHeight + 16,
        text: `${power > 0 ? '+' : ''}${power.toFixed(2)} D ${converging ? 'convex' : 'concave'}`,
        fontSize: 10.5,
        fill: 'var(--text-secondary)',
        textAnchor: 'middle',
      },
    ];
  }

  getScene(_alpha: number): readonly SceneNode[] {
    this.anchors.publishAll({ eyeLens: { position: { x: EYE.lensX, y: EYE.centreY } } });
    return [group('eye-anatomy', this.anatomy()), group('eye-rays', this.rays()), group('eye-spectacles', this.spectacles())];
  }
}
