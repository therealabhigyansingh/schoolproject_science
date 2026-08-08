/**
 * Declarative scene graph (PLAN.md §4.5). A simulation's `getScene(alpha)`
 * returns a plain tree of these nodes every render tick; the kernel
 * reconciles it against the live SVG DOM (`SvgSceneRenderer`) or, for
 * `particle-layer` nodes with `renderHint: 'canvas'`, an overlay canvas
 * sharing the same viewBox. Simulation code never touches the DOM directly.
 *
 * Every node carries a stable `id`, unique within the whole tree, which is
 * the reconciler's diff key AND the anchor system's addressing scheme.
 */

export interface Transform {
  readonly x?: number;
  readonly y?: number;
  readonly rotate?: number; // degrees
  readonly scale?: number;
}

interface BaseNode {
  readonly id: string;
  readonly className?: string;
  readonly opacity?: number;
  readonly transform?: Transform | string;
  /** Fires on pointer interaction; kept optional and cheap to check. */
  readonly interactive?: boolean;
  /**
   * What this part of the diagram *is*, shown when a viewer hovers it.
   *
   * A simulation is full of shapes a student has to already know to read — a
   * pale ellipse is a converging lens, a blue rectangle is a magnetic pole, a
   * dot is an electron coming out of the page. Naming them where they are
   * removes the guesswork without adding permanent clutter to the diagram.
   *
   * Rendered as an SVG `<title>`, so it is the browser's own tooltip and is
   * read out by screen readers, rather than a bespoke hover panel that would
   * have to be reimplemented per template.
   */
  readonly label?: string;
}

export interface GroupNode extends BaseNode {
  readonly type: 'group';
  readonly children: readonly SceneNode[];
}

export interface CircleNode extends BaseNode {
  readonly type: 'circle';
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly strokeDasharray?: string;
}

export interface EllipseNode extends BaseNode {
  readonly type: 'ellipse';
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly strokeDasharray?: string;
}

export interface RectNode extends BaseNode {
  readonly type: 'rect';
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly rx?: number;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
}

export interface LineNode extends BaseNode {
  readonly type: 'line';
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly stroke: string;
  readonly strokeWidth?: number;
  readonly strokeDasharray?: string;
  readonly markerEnd?: string;
}

export interface PathNode extends BaseNode {
  readonly type: 'path';
  readonly d: string;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly strokeDasharray?: string;
  readonly strokeLinecap?: 'butt' | 'round' | 'square';
  readonly markerStart?: string;
  readonly markerEnd?: string;
}

export interface PolygonNode extends BaseNode {
  readonly type: 'polygon';
  readonly points: readonly (readonly [number, number])[];
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
}

export interface PolylineNode extends BaseNode {
  readonly type: 'polyline';
  readonly points: readonly (readonly [number, number])[];
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
}

/**
 * An external image placed in scene coordinates — in practice a prepared SVG
 * plate (an anatomical drawing) that the simulation annotates on top of.
 *
 * The rect given here is where the image's *own* viewBox lands, so a plate
 * drawn in its own coordinates can be annotated in those same coordinates: a
 * part at (390, 620) in the source drawing is at (390, 620) in the scene. That
 * is what makes an anatomy label a data entry rather than a measurement.
 */
export interface ImageNode extends BaseNode {
  readonly type: 'image';
  readonly href: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Defaults to `xMidYMid meet`, matching how a browser fits a standalone SVG. */
  readonly preserveAspectRatio?: string;
}

export interface TextNode extends BaseNode {
  readonly type: 'text';
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly fontSize?: number;
  readonly fill?: string;
  readonly textAnchor?: 'start' | 'middle' | 'end';
  readonly fontFamily?: 'sans' | 'mono';
  readonly fontWeight?: number;
}

/** One instance inside a particle-layer node. Kept as a flat struct so hot loops can write into typed arrays. */
export interface ParticleInstance {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly fill: string;
  readonly opacity?: number;
  readonly rotation?: number;
  readonly shape?: 'circle' | 'square' | 'triangle';
}

/**
 * A layer of many small identical-ish instances (gas molecules, bubbles,
 * electrons, blood cells...). `renderHint` picks the backend; the SVG path
 * is used below the node budget in PLAN.md §9, Canvas above it — simulation
 * code does not need to know or care which one is active.
 */
export interface ParticleLayerNode extends BaseNode {
  readonly type: 'particle-layer';
  readonly renderHint: 'svg' | 'canvas';
  readonly particles: readonly ParticleInstance[];
}

export type SceneNode =
  | GroupNode
  | CircleNode
  | EllipseNode
  | RectNode
  | LineNode
  | PathNode
  | PolygonNode
  | PolylineNode
  | TextNode
  | ImageNode
  | ParticleLayerNode;

export function group(id: string, children: readonly SceneNode[], extra: Partial<Omit<GroupNode, 'type' | 'id' | 'children'>> = {}): GroupNode {
  return { type: 'group', id, children, ...extra };
}
