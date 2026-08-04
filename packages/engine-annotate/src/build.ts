import { vec2 } from '@sci/core-math';
import type { Anchor } from '@sci/kernel';
import { group, type SceneNode } from '@sci/kernel';
import { type LabelBox, relaxLabelLayout } from './layout.js';
import { pathFor } from './paths.js';
import { resolvePoint } from './resolve.js';
import type { AnnotationSceneSpec, ArrowSpec, LabelSpec } from './types.js';

/** Average glyph width heuristic for the UI sans font, used to size label pill backgrounds without a DOM measurement pass. */
function estimateTextWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.56;
}

export interface AnnotationVisibility {
  readonly arrows?: ReadonlySet<string>;
  readonly labels?: ReadonlySet<string>;
}

const MARKER_URL: Record<'arrow' | 'dot', string> = {
  arrow: 'url(#sci-arrowhead)',
  dot: 'url(#sci-dot)',
};

function buildArrow(spec: ArrowSpec, anchors: ReadonlyMap<string, Anchor>): SceneNode | null {
  const from = resolvePoint(spec.from, anchors);
  const to = resolvePoint(spec.to, anchors);
  if (!from || !to) return null;

  const markerEnd = spec.markerEnd ?? 'arrow';
  const markerStart = spec.markerStart ?? 'none';

  return {
    type: 'path',
    id: `annotation-arrow-${spec.id}`,
    d: pathFor(spec.curve ?? 'straight', from, to, spec.bend),
    stroke: spec.color ?? 'var(--sci-flow-arrow)',
    strokeWidth: spec.width ?? 2,
    strokeDasharray: spec.dashed || spec.animated ? '6 4' : undefined,
    fill: 'none',
    strokeLinecap: 'round',
    markerStart: markerStart === 'none' ? undefined : MARKER_URL[markerStart],
    markerEnd: markerEnd === 'none' ? undefined : MARKER_URL[markerEnd],
    className: spec.animated ? 'sci-arrow-flow' : undefined,
  };
}

interface ResolvedLabel {
  readonly spec: LabelSpec;
  readonly anchorPos: { x: number; y: number };
}

function buildLabels(labels: readonly LabelSpec[], anchors: ReadonlyMap<string, Anchor>): SceneNode[] {
  const resolved: ResolvedLabel[] = [];
  for (const spec of labels) {
    const anchorPos = resolvePoint(spec.anchor, anchors);
    if (anchorPos) resolved.push({ spec, anchorPos });
  }
  if (resolved.length === 0) return [];

  const boxes: LabelBox[] = resolved.map(({ spec, anchorPos }) => {
    const fontSize = spec.fontSize ?? 13;
    const prefix = spec.stepNumber !== undefined ? `${spec.stepNumber}. ` : '';
    const width = estimateTextWidth(prefix + spec.text, fontSize) + 16;
    const height = fontSize + 12;
    const offset = spec.offset ?? vec2(0, -24);
    return {
      id: spec.id,
      x: anchorPos.x + offset.x - width / 2,
      y: anchorPos.y + offset.y - height,
      width,
      height,
      targetX: anchorPos.x + offset.x,
      targetY: anchorPos.y + offset.y,
    };
  });

  const relaxed = relaxLabelLayout(boxes);
  const relaxedById = new Map(relaxed.map((b) => [b.id, b]));

  const nodes: SceneNode[] = [];
  for (const { spec, anchorPos } of resolved) {
    const box = relaxedById.get(spec.id);
    if (!box) continue;
    const fontSize = spec.fontSize ?? 13;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const variant = spec.variant ?? 'pill';

    const children: SceneNode[] = [];

    if (spec.leader ?? true) {
      children.push({
        type: 'line',
        id: `annotation-label-leader-${spec.id}`,
        x1: anchorPos.x,
        y1: anchorPos.y,
        x2: cx,
        y2: cy,
        stroke: spec.color ?? 'var(--text-tertiary)',
        strokeWidth: 1,
        strokeDasharray: '2 3',
      });
      children.push({
        type: 'circle',
        id: `annotation-label-dot-${spec.id}`,
        cx: anchorPos.x,
        cy: anchorPos.y,
        r: 2.5,
        fill: spec.color ?? 'var(--text-tertiary)',
      });
    }

    if (variant !== 'plain') {
      children.push({
        type: 'rect',
        id: `annotation-label-bg-${spec.id}`,
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        rx: variant === 'pill' ? box.height / 2 : 4,
        fill: 'var(--surface-raised)',
        stroke: 'var(--border-default)',
        strokeWidth: 1,
      });
    }

    const text = spec.stepNumber !== undefined ? `${spec.stepNumber}. ${spec.text}` : spec.text;
    children.push({
      type: 'text',
      id: `annotation-label-text-${spec.id}`,
      x: cx,
      y: cy + fontSize * 0.34,
      text,
      fontSize,
      fill: spec.color ?? 'var(--text-primary)',
      textAnchor: 'middle',
    });

    nodes.push(group(`annotation-label-${spec.id}`, children));
  }

  return nodes;
}

/**
 * Pure builder: (anchors + spec) -> scene nodes. This is the entire public
 * surface a simulation needs from the annotation engine — call it once per
 * frame with the simulation's own live anchor snapshot and splice the
 * result into the simulation's scene tree.
 */
export function buildAnnotationScene(
  spec: AnnotationSceneSpec,
  anchors: ReadonlyMap<string, Anchor>,
  visibility?: AnnotationVisibility,
): SceneNode[] {
  const arrows = (spec.arrows ?? [])
    .filter((a) => !visibility?.arrows || visibility.arrows.has(a.id))
    .map((a) => buildArrow(a, anchors))
    .filter((n): n is SceneNode => n !== null);

  const visibleLabels = (spec.labels ?? []).filter((l) => !visibility?.labels || visibility.labels.has(l.id));
  const labels = buildLabels(visibleLabels, anchors);

  return [group('annotation-arrows', arrows), ...labels];
}
