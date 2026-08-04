import {
  type OpticalImageResult,
  buildMirrorPrincipalRays,
  describeImage,
  mirrorFocalLength,
  mirrorImage,
} from '@sci/engine-physics';
import { type SceneNode, SimulationEngine, group } from '@sci/kernel';
import { buildAnnotationScene } from '@sci/engine-annotate';
import { BENCH, mirrorArcPath, mirrorHatchLines, toScreen } from './geometry.js';
import { concaveMirrorParams } from './params.js';

export interface MirrorSimState {
  readonly u: number;
  readonly f: number;
  readonly objectHeight: number;
  readonly image: OpticalImageResult;
}

/**
 * P-02 (docs/SIMULATION-INVENTORY.md): concave/convex mirror ray diagram.
 * Deliberately has almost no time-dependent physics — an optical bench is
 * an instantaneous configuration, not something that evolves under a clock
 * the way a reaction or a circuit does. `onStep` is a no-op; every frame's
 * `getScene()` re-solves the mirror formula directly from the current
 * parameter values. This is still a fully valid `SimulationEngine`: the
 * "solver-backed, non-scripted outcome" property (PLAN.md's T1 definition)
 * comes from resolving `mirrorImage()` fresh for whatever object position
 * the student drags to, not from continuous-time integration.
 */
export class ConcaveMirrorSim extends SimulationEngine<typeof concaveMirrorParams, MirrorSimState> {
  constructor(seed: number | string = 'p02-concave-mirror') {
    super({ schema: concaveMirrorParams, seed });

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

  protected onStep(_dt: number): void {
    // No time-dependent state — see class doc comment.
  }

  private computeImage(): { u: number; f: number; objectHeight: number; image: OpticalImageResult } {
    const values = this.params.getAll();
    const f = mirrorFocalLength(values.mirrorType, values.focalLength);
    const u = -values.objectDistance;
    const image = mirrorImage(u, f, values.objectHeight);
    return { u, f, objectHeight: values.objectHeight, image };
  }

  protected getState(): MirrorSimState {
    return this.computeImage();
  }

  override describeState(): string {
    const { image } = this.computeImage();
    const values = this.params.getAll();
    const mirrorLabel = values.mirrorType === 'concave' ? 'Concave' : 'Convex';
    return `${mirrorLabel} mirror, object at ${values.objectDistance} cm. ${describeImage(image, 'mirror')}`;
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const { u, f, objectHeight, image } = this.computeImage();
    const values = this.params.getAll();

    const pole = toScreen(0, 0);
    const focus = toScreen(f, 0);
    const centre = toScreen(2 * f, 0);
    const objectTip = toScreen(u, objectHeight);
    const objectBase = toScreen(u, 0);
    const imageTip = Number.isFinite(image.v) ? toScreen(image.v, image.imageHeight) : null;
    const imageBase = Number.isFinite(image.v) ? toScreen(image.v, 0) : null;

    this.anchors.publishAll({
      pole: { position: pole },
      focus: { position: focus },
      centre: { position: centre },
      object: { position: objectTip },
      ...(imageTip ? { image: { position: imageTip } } : {}),
    });

    const rays = values.showConstructionRays
      ? buildMirrorPrincipalRays({
          objectHeight,
          u,
          f,
          v: image.v,
          imageHeight: image.imageHeight,
          atInfinity: image.atInfinity,
          real: image.real,
        })
      : [];

    const rayNodes: SceneNode[] = rays.map((ray) => ({
      type: 'path',
      id: `mirror-${ray.id}`,
      d: ray.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toScreen(p.x, p.y).x} ${toScreen(p.x, p.y).y}`).join(' '),
      stroke: 'var(--sci-light-ray)',
      strokeWidth: 1.75,
      strokeDasharray: ray.virtual ? '5 4' : undefined,
      fill: 'none',
      strokeLinecap: 'round',
    }));

    const annotations = buildAnnotationScene(
      {
        labels: [
          { id: 'label-pole', anchor: { anchor: 'pole' }, text: 'P', variant: 'plain', offset: { x: 0, y: 16 } },
          { id: 'label-focus', anchor: { anchor: 'focus' }, text: 'F', variant: 'plain', offset: { x: 0, y: 16 }, leader: false },
          { id: 'label-centre', anchor: { anchor: 'centre' }, text: 'C', variant: 'plain', offset: { x: 0, y: 16 }, leader: false },
          { id: 'label-object', anchor: { anchor: 'object' }, text: 'Object', variant: 'pill', color: 'var(--brand-600)' },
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
        ],
      },
      this.anchors.getAll(),
    );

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
        },
      ]),
      group('mirror', [
        { type: 'path', id: 'mirror-arc', d: mirrorArcPath(values.mirrorType), stroke: 'var(--brand-500)', strokeWidth: 2.5, fill: 'none' },
        ...mirrorHatchLines(values.mirrorType).map((line, i) => ({
          type: 'line' as const,
          id: `mirror-hatch-${i}`,
          ...line,
          stroke: 'var(--border-strong)',
          strokeWidth: 1,
        })),
        { type: 'circle', id: 'pole-tick', cx: pole.x, cy: pole.y, r: 2, fill: 'var(--text-tertiary)' },
        { type: 'circle', id: 'focus-tick', cx: focus.x, cy: focus.y, r: 2, fill: 'var(--text-tertiary)' },
        { type: 'circle', id: 'centre-tick', cx: centre.x, cy: centre.y, r: 2, fill: 'var(--text-tertiary)' },
      ]),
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
              },
            ]),
          ]
        : []),
      ...annotations,
    ];
  }
}
