import {
  type OpticalImageResult,
  type PrincipalRay,
  buildLensPrincipalRays,
  buildMirrorPrincipalRays,
  classifyImage,
  describeImage,
  lensFocalLength,
  lensImage,
  mirrorFocalLength,
  mirrorImage,
} from '@sci/engine-physics';
import { buildAnnotationScene } from '@sci/engine-annotate';
import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { CurveType, RayOpticsBenchConfig } from './config.js';
import { BENCH, elementDescription, elementLabel, lensBodyPath, lensSymbolPaths, mirrorArcPath, mirrorHatchLines, planeMirrorPath, toScreen } from './geometry.js';

export interface RayOpticsBenchState {
  readonly u: number;
  readonly f: number | null;
  readonly objectHeight: number;
  readonly image: OpticalImageResult;
}

function buildSchema(config: RayOpticsBenchConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {
    objectDistance: {
      kind: 'number',
      label: 'Object distance',
      unit: 'cm',
      min: config.objectDistance.min,
      max: config.objectDistance.max,
      step: config.objectDistance.step ?? 1,
      default: config.objectDistance.default,
    },
    objectHeight: {
      kind: 'number',
      label: 'Object height',
      unit: 'cm',
      min: config.objectHeight.min,
      max: config.objectHeight.max,
      step: config.objectHeight.step ?? 0.5,
      default: config.objectHeight.default,
    },
    showConstructionRays: {
      kind: 'boolean',
      label: 'Show all principal rays',
      default: true,
    },
  };

  if (config.elementKind !== 'plane-mirror' && config.focalLength) {
    schema.focalLength = {
      kind: 'number',
      label: 'Focal length',
      unit: 'cm',
      min: config.focalLength.min,
      max: config.focalLength.max,
      step: config.focalLength.step ?? 1,
      default: config.focalLength.default,
    };
  }

  if (config.allowElementTypeToggle && config.elementKind === 'curved-mirror') {
    schema.curveType = {
      kind: 'select',
      label: 'Mirror type',
      options: [
        { value: 'concave', label: 'Concave' },
        { value: 'convex', label: 'Convex' },
      ],
      default: config.curveType ?? 'concave',
    };
  }
  if (config.allowElementTypeToggle && config.elementKind === 'lens') {
    schema.curveType = {
      kind: 'select',
      label: 'Lens type',
      options: [
        { value: 'convex', label: 'Convex' },
        { value: 'concave', label: 'Concave' },
      ],
      default: config.curveType ?? 'convex',
    };
  }

  return schema;
}

/**
 * Ray-optics bench template (PLAN.md §6.1): one simulation engine covering
 * plane mirrors, curved mirrors (concave/convex), and thin lenses
 * (convex/concave). A catalog entry is this class plus a
 * `RayOpticsBenchConfig` — see `packages/sims/src/p02-concave-mirror` for
 * the config that reproduces the original Phase 0 pilot, and
 * `docs/SIMULATION-INVENTORY.md` for which inventory IDs this template
 * covers (P-01–P-13, P-19).
 *
 * Like the pilot it generalises, this has no time-dependent physics — an
 * optical bench is an instantaneous configuration. `onStep` is a no-op;
 * `getScene()` re-solves from the current parameter values every frame.
 */
export class RayOpticsBenchSim extends SimulationEngine<ParamSchema, RayOpticsBenchState> {
  readonly config: RayOpticsBenchConfig;

  constructor(config: RayOpticsBenchConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;

    this.probes.register({
      id: 'imageDistance',
      label: 'Image distance (v)',
      unit: 'cm',
      format: (v: number) => (Number.isFinite(v) ? v.toFixed(1) : '∞'),
      read: (state) => state.image.v,
    });
    this.probes.register({
      id: 'magnification',
      label: 'Magnification (m)',
      format: (m: number) => m.toFixed(2),
      read: (state) => state.image.m,
    });
    this.probes.register({
      id: 'imageHeight',
      label: 'Image height',
      unit: 'cm',
      format: (h: number) => (Number.isFinite(h) ? h.toFixed(1) : '∞'),
      read: (state) => state.image.imageHeight,
    });
  }

  private activeCurveType(): CurveType | undefined {
    if (this.config.elementKind === 'plane-mirror') return undefined;
    const values = this.params.getAll();
    return (values.curveType as CurveType | undefined) ?? this.config.curveType;
  }

  private compute(): RayOpticsBenchState {
    const values = this.params.getAll();
    const objectHeight = values.objectHeight as number;
    const u = -(values.objectDistance as number);
    const curveType = this.activeCurveType();

    if (this.config.elementKind === 'plane-mirror') {
      // Always virtual, erect, same-size — no formula to solve, only a reflection about x=0.
      const image = classifyImage(-u, 1, objectHeight, true);
      return { u, f: null, objectHeight, image };
    }

    const focalLength = values.focalLength as number;

    if (this.config.elementKind === 'curved-mirror') {
      const f = mirrorFocalLength(curveType ?? 'concave', focalLength);
      return { u, f, objectHeight, image: mirrorImage(u, f, objectHeight) };
    }

    const f = lensFocalLength(curveType ?? 'convex', focalLength);
    return { u, f, objectHeight, image: lensImage(u, f, objectHeight) };
  }

  protected onStep(_dt: number): void {
    // No time-dependent state — an optical bench is an instantaneous configuration.
  }

  protected getState(): RayOpticsBenchState {
    return this.compute();
  }

  override describeState(): string {
    const { image } = this.compute();
    const label = elementLabel(this.config.elementKind, this.activeCurveType());
    const values = this.params.getAll();
    return `${label}, object at ${values.objectDistance} cm. ${describeImage(image, this.config.elementKind === 'lens' ? 'lens' : 'mirror')}`;
  }

  private buildRays(state: RayOpticsBenchState): PrincipalRay[] {
    const { u, f, objectHeight, image } = state;
    if (this.config.elementKind === 'plane-mirror') {
      // Two simple construction rays: object -> a mirror point -> reflected back toward the (always virtual) image.
      const image2 = { x: image.v, y: image.imageHeight };
      const heights = [objectHeight * 0.65, objectHeight * 0.15];
      return heights.flatMap((hitHeight, i) => {
        const hit = { x: 0, y: hitHeight };
        const object = { x: u, y: objectHeight };
        const dx = hit.x - image2.x;
        const dy = hit.y - image2.y;
        const len = Math.hypot(dx, dy) || 1;
        const away = { x: hit.x + (dx / len) * 50, y: hit.y + (dy / len) * 50 };
        return [
          { id: `ray-${i}`, points: [object, hit, away] },
          { id: `ray-${i}-virtual`, points: [hit, image2], virtual: true },
        ];
      });
    }

    if (f === null) return [];

    if (this.config.elementKind === 'curved-mirror') {
      return buildMirrorPrincipalRays({
        objectHeight,
        u,
        f,
        v: image.v,
        imageHeight: image.imageHeight,
        atInfinity: image.atInfinity,
        real: image.real,
      });
    }

    return buildLensPrincipalRays({
      objectHeight,
      u,
      f,
      v: image.v,
      imageHeight: image.imageHeight,
      atInfinity: image.atInfinity,
      real: image.real,
    });
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const state = this.compute();
    const { u, f, objectHeight, image } = state;
    const values = this.params.getAll();
    const curveType = this.activeCurveType();

    const centre = toScreen(0, 0);
    const objectTip = toScreen(u, objectHeight);
    const objectBase = toScreen(u, 0);
    const imageTip = Number.isFinite(image.v) ? toScreen(image.v, image.imageHeight) : null;
    const imageBase = Number.isFinite(image.v) ? toScreen(image.v, 0) : null;
    const focus = f !== null ? toScreen(f, 0) : null;
    const farFocus = f !== null && this.config.elementKind === 'lens' ? toScreen(-f, 0) : null;
    const centreOfCurvature = f !== null && this.config.elementKind === 'curved-mirror' ? toScreen(2 * f, 0) : null;

    this.anchors.publishAll({
      centre: { position: centre },
      object: { position: objectTip },
      ...(imageTip ? { image: { position: imageTip } } : {}),
      ...(focus ? { focus: { position: focus } } : {}),
    });

    const rays = values.showConstructionRays ? this.buildRays(state) : [];
    const rayNodes: SceneNode[] = rays.map((ray) => ({
      type: 'path',
      id: `optics-${ray.id}`,
      d: ray.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toScreen(p.x, p.y).x} ${toScreen(p.x, p.y).y}`).join(' '),
      stroke: 'var(--sci-light-ray)',
      strokeWidth: 1.75,
      strokeDasharray: ray.virtual ? '5 4' : undefined,
      fill: 'none',
      strokeLinecap: 'round',
      label: ray.virtual
        ? 'A dashed ray: light does not really travel here. It is where the eye traces the rays back to, which is why the image is virtual.'
        : 'A principal ray — one of the standard construction rays whose path through the element is known in advance.',
    }));

    const describeElement = elementDescription(this.config.elementKind, curveType);
    const elementNodes: SceneNode[] =
      this.config.elementKind === 'plane-mirror'
        ? [{ type: 'path', id: 'element-plane-mirror', d: planeMirrorPath(), stroke: 'var(--brand-500)', strokeWidth: 3, fill: 'none', label: describeElement }]
        : this.config.elementKind === 'curved-mirror'
          ? [
              {
                type: 'path',
                id: 'element-mirror-arc',
                d: mirrorArcPath(curveType ?? 'concave'),
                stroke: 'var(--brand-500)',
                strokeWidth: 2.5,
                fill: 'none',
                label: describeElement,
              },
              ...mirrorHatchLines(curveType ?? 'concave').map((line, i) => ({
                type: 'line' as const,
                id: `element-hatch-${i}`,
                ...line,
                stroke: 'var(--border-strong)',
                strokeWidth: 1,
              })),
            ]
          : [
              // The glass itself, under the symbol. Opaque rather than tinted:
              // a lens you can see the rays *through* reads as a coloured
              // region rather than as an object in the beam.
              //
              // Unstroked, so the shape of the glass reads as glass. An outline
              // in the same colour as the lens symbol competes with it — the
              // symbol is the thing the ray construction is drawn against, and
              // there should only be one set of lines claiming to be the lens.
              {
                type: 'path' as const,
                id: 'element-lens-body',
                d: lensBodyPath(curveType ?? 'convex'),
                fill: 'var(--sci-glass)',
                label: describeElement,
              },
              ...lensSymbolPaths(curveType ?? 'convex').map((d, i) => ({
                type: 'path' as const,
                id: `element-lens-${i}`,
                d,
                stroke: 'var(--brand-500)',
                strokeWidth: i === 0 ? 2.5 : 2,
                fill: 'none',
                label: describeElement,
              })),
            ];

    const focusMarkers: SceneNode[] = [
      {
        type: 'circle',
        id: 'centre-tick',
        cx: centre.x,
        cy: centre.y,
        r: 2,
        fill: 'var(--text-tertiary)',
        label: this.config.elementKind === 'lens' ? 'Optical centre (O) — a ray through here passes straight on, undeviated.' : 'Pole (P) — the centre of the reflecting surface. All distances are measured from here.',
      },
      ...(focus
        ? [
            {
              type: 'circle' as const,
              id: 'focus-tick',
              cx: focus.x,
              cy: focus.y,
              r: 2,
              fill: 'var(--text-tertiary)',
              label: 'Principal focus (F) — where rays parallel to the axis meet, or appear to come from. Its distance from the centre is the focal length.',
            },
          ]
        : []),
      ...(farFocus
        ? [{ type: 'circle' as const, id: 'far-focus-tick', cx: farFocus.x, cy: farFocus.y, r: 2, fill: 'var(--text-tertiary)', label: 'The second principal focus — a lens has one on each side, both at the focal length.' }]
        : []),
      ...(centreOfCurvature
        ? [
            {
              type: 'circle' as const,
              id: 'coc-tick',
              cx: centreOfCurvature.x,
              cy: centreOfCurvature.y,
              r: 2,
              fill: 'var(--text-tertiary)',
              label: 'Centre of curvature (C) — the centre of the sphere the mirror is a piece of, at twice the focal length.',
            },
          ]
        : []),
    ];

    const labels = [
      { id: 'label-centre', anchor: { anchor: 'centre' } as const, text: this.config.elementKind === 'lens' ? 'O' : 'P', variant: 'plain' as const, offset: { x: 0, y: 16 }, leader: false },
      ...(focus ? [{ id: 'label-focus', anchor: { anchor: 'focus' } as const, text: 'F', variant: 'plain' as const, offset: { x: 0, y: 16 }, leader: false }] : []),
      { id: 'label-object', anchor: { anchor: 'object' } as const, text: 'Object', variant: 'pill' as const, color: 'var(--brand-600)' },
      ...(imageTip
        ? [
            {
              id: 'label-image',
              anchor: { anchor: 'image' } as const,
              text: image.real ? 'Image (real)' : 'Image (virtual)',
              variant: 'pill' as const,
              color: image.real ? 'var(--sci-success)' : 'var(--accent-700)',
            },
          ]
        : []),
    ];

    const annotations = buildAnnotationScene({ labels }, this.anchors.getAll());

    return [
      group('principal-axis', [
        {
          type: 'line',
          id: 'axis-line',
          x1: 20,
          y1: BENCH.axisY,
          x2: BENCH.viewBoxWidth - 10,
          y2: BENCH.axisY,
          stroke: 'var(--border-strong)',
          strokeWidth: 1,
          strokeDasharray: '4 4',
          label: 'Principal axis — the line through the centre of the element, perpendicular to it. Every distance in the formula is measured along here.',
        },
      ]),
      group('element', [...elementNodes, ...focusMarkers]),
      group('rays', rayNodes),
      group('object-arrow', [
        {
          type: 'line',
          id: 'object-line',
          x1: objectBase.x,
          y1: objectBase.y,
          x2: objectTip.x,
          y2: objectTip.y,
          stroke: 'var(--brand-600)',
          strokeWidth: 2.5,
          markerEnd: 'url(#sci-arrowhead)',
          label: `The object, ${values.objectDistance as number} cm from the element and ${values.objectHeight as number} cm tall.`,
        },
      ]),
      ...(imageTip && imageBase
        ? [
            group('image-arrow', [
              {
                type: 'line' as const,
                id: 'image-line',
                x1: imageBase.x,
                y1: imageBase.y,
                x2: imageTip.x,
                y2: imageTip.y,
                stroke: image.real ? 'var(--sci-success)' : 'var(--accent-700)',
                strokeWidth: 2.5,
                strokeDasharray: image.real ? undefined : '5 4',
                markerEnd: 'url(#sci-arrowhead)',
                label: image.real
                  ? 'A real image — the rays actually meet here, so it could be caught on a screen. Real images are inverted.'
                  : 'A virtual image — the rays only appear to come from here, so no screen can catch it. Virtual images are erect. It is drawn dashed for that reason.',
              },
            ]),
          ]
        : []),
      ...annotations,
    ];
  }
}
