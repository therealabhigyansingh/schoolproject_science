import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { EyeBenchConfig, EyeCondition } from './config.js';

export const EYE_STAGE = { viewBoxWidth: 560, viewBoxHeight: 300 };

/**
 * Where the eye sits on the stage. The retina is at a *fixed* place: what
 * moves as the controls change is where the light comes to a focus, which is
 * the thing every one of these entries is about.
 */
const EYE = { lensX: 322, centreY: 150, radius: 82, retinaX: 468 };

/** Half the height of the drawn pupil, and so how far apart the two traced rays cross the lens. */
const PUPIL_PX = 21;

/**
 * Distance from the eye lens to the retina, in centimetres. The same in every
 * one of these eyes: 2.5 cm is a normal eyeball, and none of the defects
 * modelled here is a matter of length.
 */
const RETINA_DISTANCE_CM = 2.5;

/**
 * Power of the fully relaxed eye lens, in dioptres.
 *
 * This is where the defect lives. NCERT §10.2.1 gives two causes for
 * short-sightedness — "excessive curvature of the eye lens" or "elongation of
 * the eyeball" — and the two are optically equivalent: what matters is the
 * lens power measured against the eyeball's length. Putting the defect in the
 * lens is the version worth drawing, because then the retina stays put and the
 * beam is seen falling short of it or reaching past it. Moving the retina
 * instead hides the effect being demonstrated inside the anatomy.
 *
 * 40 D brings parallel light to a focus at 2.5 cm, so a 40 D lens on a 2.5 cm
 * eyeball is emmetropic. 42 D converges too soon; 38 D not soon enough.
 *
 * The relaxed power must not be derived from the retina distance. Setting it
 * to 1/(retina distance) would make every eye focus infinity onto its own
 * retina by construction, and no eye could ever be short-sighted: the defect
 * would be defined away.
 */
const RELAXED_LENS_POWER_D: Record<EyeCondition, number> = {
  normal: 40,
  myopia: 42, // over-converging: distant images fall short of the retina
  hypermetropia: 38, // under-converging: near images would fall beyond it
  presbyopia: 40, // a normal lens that has lost its range, not its strength
};

/** How much the eye can add to its own lens power by accommodating, in dioptres. */
const ACCOMMODATION_RANGE: Record<EyeCondition, number> = {
  normal: 4,
  myopia: 4,
  hypermetropia: 4,
  presbyopia: 1, // the whole defect: the ciliary muscle can no longer do much
};

/**
 * Diameter of the pupil in ordinary room light, in millimetres, and the
 * angular size of the smallest blur the retina can tell from a point.
 *
 * Together these decide whether an image counts as sharp. A blur circle
 * smaller than the eye's own resolution is a sharp image — there is nothing
 * further to be gained by focusing better. Two arcminutes is about twice the
 * finest detail a healthy eye resolves, which is roughly where defocus starts
 * to be noticeable rather than merely measurable.
 *
 * These two numbers together imply a tolerance of about a fifth of a dioptre,
 * which is why spectacles are prescribed in quarter-dioptre steps. Comparing
 * image distances against a made-up threshold in centimetres instead gets the
 * same kind of answer for none of these reasons, and cannot say *how* blurred.
 */
const PUPIL_DIAMETER_MM = 3;
const RESOLVABLE_BLUR_ARCMIN = 2;

/**
 * Screen units per centimetre by which the image misses the retina.
 *
 * Heavily exaggerated, because the misses are fractions of a millimetre on an
 * eyeball 25 mm long: drawn to scale the crossing point would sit inside the
 * line width of the retina in every one of these conditions. Only the error is
 * stretched — the retina and the lens stay where the anatomy puts them.
 */
const FOCUS_ERROR_PX_PER_CM = 320;

/**
 * The drawn crystalline lens, relaxed and at full accommodation.
 *
 * Squeezing the lens is the mechanism the syllabus names, so it has to be
 * visible: the ciliary muscles let the lens bulge, which makes it fatter
 * front-to-back and a little shorter across, and a fatter lens is a stronger
 * one. Drawing an unchanging ellipse leaves accommodation as something the
 * readouts assert and the picture contradicts.
 */
const LENS_SHAPE = { relaxedRx: 8, squeezedRx: 15, relaxedRy: 31, squeezedRy: 26 };

export interface EyeBenchState {
  readonly objectDistanceCm: number;
  readonly requiredPowerD: number;
  readonly availablePowerD: number;
  readonly imageDistanceCm: number;
  readonly retinaDistanceCm: number;
  readonly focusErrorCm: number;
  /** Power available minus power needed. Positive means the image forms in front of the retina. */
  readonly defocusD: number;
  /** Diameter of the patch one point of the object spreads into on the retina, in millimetres. */
  readonly blurDiameterMm: number;
  readonly focused: boolean;
  /** Power the eye's own lens is holding, spectacles excluded. */
  readonly eyeLensPowerD: number;
  /** How much of that is the ciliary muscle working, in dioptres above relaxed. */
  readonly accommodationD: number;
  /**
   * That accommodation as a fraction of a *healthy young* eye's full range — 0
   * relaxed, 1 as round as any lens gets.
   *
   * Against a healthy eye's range and not against this eye's own, because it
   * decides how fat the lens is drawn and a stiff lens does not become a round
   * one just by reaching its limit. Scaling by each eye's own range would draw
   * the presbyopic lens fully bulged at the 1 D it can manage, which says the
   * opposite of what presbyopia is.
   */
  readonly accommodationFraction: number;
  /**
   * True when the object is far enough away that the eye could not tell it from
   * infinity — the extra power it would take to focus infinity instead is less
   * than the eye can resolve.
   */
  readonly effectivelyInfinite: boolean;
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
      unit: 'mm',
      format: (v: number) => (Number.isFinite(v) ? Math.abs(v * 10).toFixed(2) : '∞'),
      read: (state) => state.focusErrorCm,
    });
    this.probes.register({
      id: 'blur',
      label: 'Blur on the retina',
      unit: 'mm',
      format: (v: number) => (Number.isFinite(v) ? v.toFixed(3) : '∞'),
      read: (state) => state.blurDiameterMm,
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
      id: 'accommodation',
      label: 'Accommodation in use',
      unit: 'D',
      format: (v: number) => v.toFixed(2),
      read: (state) => state.accommodationD,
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
    return RETINA_DISTANCE_CM;
  }

  /**
   * The range of power the eye's own lens can take, in dioptres.
   *
   * It can add up to `ACCOMMODATION_RANGE` above its relaxed power by
   * tightening the ciliary muscle — which is exactly what accommodation is,
   * and what fails in presbyopia. It cannot go *below* relaxed, which is why a
   * short-sighted eye cannot simply un-focus its way out of the problem.
   */
  private eyePowerRange(): { relaxed: number; maximum: number } {
    const relaxed = RELAXED_LENS_POWER_D[this.config.condition];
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

    // Defocus, in dioptres: how much power the eye has beyond what this object
    // needs. It is the difference of the two reciprocals of image distance, and
    // the `1/u` terms cancel, so it is simply available minus needed.
    const defocus = totalPower - requiredPower;

    // The cone of light from the pupil is still this wide when it reaches the
    // retina, so one point of the object spreads into a patch this size:
    // pupil × defocus × retina distance. Sharp means that patch is smaller than
    // the finest thing the retina could have resolved anyway.
    const blurDiameterMm = PUPIL_DIAMETER_MM * Math.abs(defocus) * retinaM;
    const resolvableMm = (RESOLVABLE_BLUR_ARCMIN / 60) * (Math.PI / 180) * retinaM * 1000;

    // The same tolerance expressed as power rather than as blur: the smallest
    // change in lens power this eye could possibly notice, about a fifth of a
    // dioptre. An object needs 1/u dioptres more than infinity does, so once
    // 1/u falls below the tolerance the two are the same thing to this eye.
    const resolvableD = resolvableMm / (PUPIL_DIAMETER_MM * retinaM);
    const accommodation = eyePower - relaxed;

    return {
      objectDistanceCm: this.objectDistanceCm,
      requiredPowerD: requiredPower,
      availablePowerD: totalPower,
      imageDistanceCm,
      retinaDistanceCm: this.retinaDistanceCm,
      focusErrorCm: focusError,
      defocusD: defocus,
      blurDiameterMm,
      focused: blurDiameterMm <= resolvableMm,
      eyeLensPowerD: eyePower,
      accommodationD: accommodation,
      accommodationFraction: Math.min(1, Math.max(0, accommodation / ACCOMMODATION_RANGE.normal)),
      effectivelyInfinite: 1 / u <= resolvableD,
    };
  }

  override describeState(): string {
    const state = this.getState();
    if (state.focused) return `${this.config.title}: the image falls on the retina — the object is seen sharply.`;
    const where = state.defocusD > 0 ? 'in front of' : 'behind';
    const missMm = Number.isFinite(state.focusErrorCm) ? `${Math.abs(state.focusErrorCm * 10).toFixed(2)} mm ` : '';
    return `${this.config.title}: the light comes to a focus ${missMm}${where} the retina, spreading each point into a ${state.blurDiameterMm.toFixed(2)} mm patch — so it looks blurred.`;
  }

  /** The eyeball, with the parts the syllabus names. */
  private anatomy(): SceneNode[] {
    if (this.config.showAnatomy === false) return [];
    const { lensX, centreY, radius, retinaX } = EYE;
    const state = this.getState();
    // A lens under strain is fatter and shorter; a relaxed one is thin and
    // tall. Presbyopia has almost no range, so its lens barely moves — which
    // is the defect, drawn.
    const squeeze = state.accommodationFraction;
    const lensRx = LENS_SHAPE.relaxedRx + squeeze * (LENS_SHAPE.squeezedRx - LENS_SHAPE.relaxedRx);
    const lensRy = LENS_SHAPE.relaxedRy + squeeze * (LENS_SHAPE.squeezedRy - LENS_SHAPE.relaxedRy);
    const lensNote =
      state.accommodationD < 0.05
        ? 'relaxed and at its thinnest — this is the shape that focuses distant objects'
        : `squeezed by the ciliary muscles into ${state.accommodationD.toFixed(2)} D more power than relaxed, to focus something nearer`;
    const nodes: SceneNode[] = [
      {
        type: 'circle',
        id: 'eye-ball',
        cx: retinaX - radius,
        cy: centreY,
        r: radius,
        fill: 'var(--surface-raised)',
        stroke: 'var(--border-strong)',
        strokeWidth: 2,
        label: 'The eyeball, about 2.5 cm from lens to retina. Every eye here is that length — what differs between them is the power of the lens.',
      },
      // Cornea: the bulge at the front.
      {
        type: 'path',
        id: 'eye-cornea',
        d: `M ${lensX - 6} ${centreY - 34} Q ${lensX - 30} ${centreY} ${lensX - 6} ${centreY + 34}`,
        stroke: 'var(--sci-conductor)',
        strokeWidth: 2.5,
        fill: 'none',
        label: 'Cornea — the transparent bulge at the front, where most of the bending of light actually happens.',
      },
      // Crystalline lens, drawn at whatever shape it is currently held in.
      {
        type: 'ellipse',
        id: 'eye-lens',
        cx: lensX,
        cy: centreY,
        rx: lensRx,
        ry: lensRy,
        fill: 'var(--sci-glass)',
        stroke: 'var(--border-strong)',
        strokeWidth: 1.5,
        label: `Crystalline lens, ${lensNote}. Holding ${state.eyeLensPowerD.toFixed(2)} D altogether.`,
      },
      // Ciliary muscles, which pull the lens rounder. Drawn thicker as they work.
      {
        type: 'line',
        id: 'eye-ciliary-top',
        x1: lensX,
        y1: centreY - lensRy - 2,
        x2: lensX,
        y2: centreY - LENS_SHAPE.relaxedRy - 9,
        stroke: 'var(--sci-heat)',
        strokeWidth: 2 + squeeze * 4,
        label: 'Ciliary muscle. Tightening it lets the lens bulge, which raises its power — that is accommodation.',
      },
      {
        type: 'line',
        id: 'eye-ciliary-bottom',
        x1: lensX,
        y1: centreY + lensRy + 2,
        x2: lensX,
        y2: centreY + LENS_SHAPE.relaxedRy + 9,
        stroke: 'var(--sci-heat)',
        strokeWidth: 2 + squeeze * 4,
        label: 'Ciliary muscle. Tightening it lets the lens bulge, which raises its power — that is accommodation.',
      },
      // Iris, above and below the pupil.
      { type: 'line', id: 'eye-iris-top', x1: lensX - 4, y1: centreY - 46, x2: lensX - 4, y2: centreY - 32, stroke: 'var(--sci-conductor)', strokeWidth: 4, label: 'Iris — controls the size of the pupil, and so how much light gets in.' },
      { type: 'line', id: 'eye-iris-bottom', x1: lensX - 4, y1: centreY + 32, x2: lensX - 4, y2: centreY + 46, stroke: 'var(--sci-conductor)', strokeWidth: 4, label: 'Iris — controls the size of the pupil, and so how much light gets in.' },
      // Retina: the back inner surface, and always in the same place.
      {
        type: 'path',
        id: 'eye-retina',
        d: `M ${retinaX - 8} ${centreY - 56} Q ${retinaX + 14} ${centreY} ${retinaX - 8} ${centreY + 56}`,
        stroke: 'var(--sci-positive-charge)',
        strokeWidth: 3,
        fill: 'none',
        label: 'Retina — the light-sensitive screen at the back. A sharp image is one that comes to a focus exactly here.',
      },
      { type: 'line', id: 'eye-optic-nerve', x1: retinaX - 4, y1: centreY + 42, x2: retinaX + 26, y2: centreY + 62, stroke: 'var(--sci-conductor)', strokeWidth: 5, label: 'Optic nerve — carries the signal from the retina to the brain.' },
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
      label('label-retina', retinaX + 18, centreY - 62, 'retina', 'start'),
      label('label-optic-nerve', retinaX + 30, centreY + 72, 'optic nerve', 'start'),
    );
    return nodes;
  }

  /**
   * Two rays from the top of the object, converging where the image actually
   * forms.
   *
   * The retina does not move; the crossing point does. A short-sighted eye
   * brings the light together in front of the retina, after which it spreads
   * out again and arrives as a patch; a long-sighted one is still converging
   * when it gets there and would not cross until beyond the back of the eye.
   * Either way the beam is drawn all the way to the retina, because the patch
   * it lands in *is* the blur.
   */
  private rays(): SceneNode[] {
    const state = this.getState();
    const { lensX, centreY, retinaX } = EYE;
    const objectX = 40;
    const objectTop = centreY - 46;

    // Only the *miss* is scaled up. Anchoring on the retina and exaggerating
    // the error keeps the retina where the anatomy puts it, and still makes a
    // fifth of a millimetre visible from the back of a classroom.
    const focusX = Number.isFinite(state.focusErrorCm)
      ? Math.min(EYE_STAGE.viewBoxWidth - 18, Math.max(lensX + 44, retinaX + state.focusErrorCm * FOCUS_ERROR_PX_PER_CM))
      : EYE_STAGE.viewBoxWidth - 18;
    const focusY = centreY + 22;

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

    // Once the object is far enough away, the eye cannot tell it from
    // infinity — the difference in the power needed is smaller than the
    // smallest difference this eye could notice. That is what "the far point of
    // a normal eye is infinity" means in practice, and the top of the slider is
    // where a class meets it.
    if (state.effectivelyInfinite) {
      nodes.push({
        type: 'text',
        id: 'object-infinity-note',
        x: objectX,
        y: centreY + 32,
        text: '— as good as infinity',
        fontSize: 10,
        fill: 'var(--text-tertiary)',
        textAnchor: 'middle',
        label:
          'Focusing something this far away takes within a fifth of a dioptre of what focusing infinity takes, and a fifth of a dioptre is below what the eye can resolve. So the rays arrive effectively parallel and the eye is at its far point.',
      });
    }

    // Where each ray crosses the retina, by running the post-lens direction on
    // to the retina plane. The two land either side of the image point, and
    // what separates them is the blur.
    const toRetina = (offset: number): number => {
      const fromLens = centreY + offset;
      const t = (retinaX - lensX) / (focusX - lensX);
      return fromLens + t * (focusY - fromLens);
    };

    for (const [index, offset] of [-PUPIL_PX, PUPIL_PX].entries()) {
      const throughLens: [number, number] = [lensX, centreY + offset];
      const onRetina: [number, number] = [retinaX, toRetina(offset)];
      const crossing: [number, number] = [focusX, focusY];
      nodes.push({
        type: 'polyline',
        id: `ray-${index}`,
        // Converging short of the retina means the beam crosses and opens out
        // again before it gets there, so the crossing is a corner in the path.
        points: focusX < retinaX ? [[objectX, objectTop], throughLens, crossing, onRetina] : [[objectX, objectTop], throughLens, onRetina],
        fill: 'none',
        stroke: 'var(--sci-light-ray)',
        strokeWidth: 2,
        label: 'Light from the top of the object, entering through the pupil.',
      });

      // Past the retina the light has been absorbed, so where it *would* have
      // met is drawn as a projection rather than as a ray.
      if (focusX > retinaX + 1) {
        nodes.push({
          type: 'line',
          id: `ray-${index}-beyond`,
          x1: onRetina[0],
          y1: onRetina[1],
          x2: crossing[0],
          y2: crossing[1],
          stroke: 'var(--sci-light-ray)',
          strokeWidth: 1.4,
          strokeDasharray: '4 4',
          opacity: 0.55,
        });
      }
    }

    // The patch the image lands in on the retina: the demonstration itself. It
    // is the width of the drawn beam where it meets the retina, so it grows and
    // shrinks with the drawn miss rather than with the physical blur — those
    // differ by the same exaggeration applied to the miss. `blurDiameterMm`
    // reports the real thing.
    const top = toRetina(-PUPIL_PX);
    const bottom = toRetina(PUPIL_PX);
    nodes.push({
      type: 'line',
      id: 'retina-patch',
      x1: retinaX,
      y1: Math.min(top, bottom) - 1,
      x2: retinaX,
      y2: Math.max(top, bottom) + 1,
      stroke: state.focused ? 'var(--sci-success)' : 'var(--sci-danger)',
      strokeWidth: 6,
      label: state.focused
        ? 'The image lands on the retina as a point — this is what sharp means.'
        : `The patch the light lands in: ${state.blurDiameterMm.toFixed(2)} mm across. Bigger than the retina can resolve, so it looks blurred.`,
    });

    nodes.push(
      {
        type: 'circle',
        id: 'focus-point',
        cx: focusX,
        cy: focusY,
        r: 4,
        fill: state.focused ? 'var(--sci-success)' : 'var(--sci-danger)',
      },
      {
        type: 'text',
        id: 'focus-label',
        x: focusX,
        y: focusY + 20,
        text: state.focused ? 'sharp on the retina' : focusX < retinaX ? 'focuses too soon' : 'would focus past the retina',
        fontSize: 10.5,
        fill: state.focused ? 'var(--sci-success)' : 'var(--sci-danger)',
        textAnchor: focusX > EYE_STAGE.viewBoxWidth - 90 ? 'end' : 'middle',
      },
    );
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
        fill: 'var(--sci-glass)',
        stroke: 'var(--border-strong)',
        strokeWidth: 1.5,
        label: `Spectacle lens: ${power > 0 ? '+' : ''}${power.toFixed(2)} D, ${converging ? 'convex (converging)' : 'concave (diverging)'}. Its power adds to the eye’s own.`,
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
