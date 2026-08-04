import type { ParticleInstance, ParticleLayerNode, SceneNode } from './types.js';

/**
 * Draws `particle-layer` nodes with `renderHint: 'canvas'` onto an overlay
 * `<canvas>` that shares the exact same viewBox coordinate space as the SVG
 * root (see SceneStage, which keeps the two pixel-aligned). This is the
 * escape hatch from PLAN.md §9: past ~1500 live nodes, SVG's per-element DOM
 * overhead breaks the 60fps budget, so dense particle systems (gas clouds,
 * Tyndall beams, electron drift) render here instead — with zero change to
 * the simulation code that produced them, since they emit the same
 * `ParticleLayerNode` either way.
 *
 * Particle coordinates are expected in the same root viewBox space as the
 * rest of the scene (i.e. particle layers are not nested inside transformed
 * groups) — this keeps the canvas/SVG coordinate mapping a single fixed
 * scale factor instead of requiring cumulative transform tracking.
 */
export class CanvasSceneRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private viewBoxWidth = 100;
  private viewBoxHeight = 100;

  mount(canvas: HTMLCanvasElement, viewBoxWidth: number, viewBoxHeight: number): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.viewBoxWidth = viewBoxWidth;
    this.viewBoxHeight = viewBoxHeight;
  }

  unmount(): void {
    this.canvas = null;
    this.ctx = null;
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    if (!this.canvas) return;
    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);
  }

  render(nodes: readonly SceneNode[]): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scaleX = canvas.width / this.viewBoxWidth;
    const scaleY = canvas.height / this.viewBoxHeight;
    ctx.scale(scaleX, scaleY);

    const layers = collectCanvasLayers(nodes);
    for (const layer of layers) {
      drawLayer(ctx, layer);
    }
    ctx.restore();
  }
}

function collectCanvasLayers(nodes: readonly SceneNode[], out: ParticleLayerNode[] = []): ParticleLayerNode[] {
  for (const node of nodes) {
    if (node.type === 'particle-layer' && node.renderHint === 'canvas') {
      out.push(node);
    } else if (node.type === 'group') {
      collectCanvasLayers(node.children, out);
    }
  }
  return out;
}

function drawLayer(ctx: CanvasRenderingContext2D, layer: ParticleLayerNode): void {
  if (layer.opacity !== undefined) ctx.globalAlpha = layer.opacity;
  for (const p of layer.particles) {
    drawParticle(ctx, p);
  }
  ctx.globalAlpha = 1;
}

function drawParticle(ctx: CanvasRenderingContext2D, p: ParticleInstance): void {
  ctx.save();
  ctx.globalAlpha = p.opacity ?? 1;
  ctx.fillStyle = p.fill;

  const shape = p.shape ?? 'circle';
  if (shape === 'circle') {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.translate(p.x, p.y);
    if (p.rotation) ctx.rotate((p.rotation * Math.PI) / 180);
    if (shape === 'square') {
      ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
    } else {
      // triangle, pointing "up" before rotation
      ctx.beginPath();
      ctx.moveTo(0, -p.r);
      ctx.lineTo(p.r * 0.866, p.r * 0.5);
      ctx.lineTo(-p.r * 0.866, p.r * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}
