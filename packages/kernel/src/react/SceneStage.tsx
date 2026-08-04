import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { CanvasSceneRenderer } from '../scene/CanvasSceneRenderer.js';
import { SvgSceneRenderer } from '../scene/SvgSceneRenderer.js';
import type { SceneNode } from '../scene/types.js';

export interface SceneStageHandle {
  /** Imperatively pushes a new scene graph to the DOM. Called directly from the sim loop — bypasses React re-render. */
  render(nodes: readonly SceneNode[]): void;
  getSvgRenderer(): SvgSceneRenderer;
}

export interface SceneStageProps {
  /** SVG viewBox, e.g. `0 0 400 300`. Also sizes the canvas particle overlay 1:1. */
  viewBox: readonly [number, number, number, number];
  className?: string;
  ariaLabel?: string;
  children?: React.ReactNode;
}

/**
 * The one place React mounts real DOM for a simulation (PLAN.md §4.5). After
 * the initial mount, all scene updates go through the imperative `render()`
 * handle rather than React props/state, so a 60fps simulation never pays a
 * React reconcile per frame — only the `SvgSceneRenderer`'s targeted DOM diff.
 *
 * The SVG layer and the canvas particle-overlay layer share one coordinate
 * system: the canvas is resized in `resize()` to track the SVG's rendered
 * pixel size while `CanvasSceneRenderer` scales drawing to the same viewBox.
 */
export const SceneStage = forwardRef<SceneStageHandle, SceneStageProps>(function SceneStage(
  { viewBox, className, ariaLabel, children },
  ref,
) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const svgRenderer = useRef(new SvgSceneRenderer());
  const canvasRenderer = useRef(new CanvasSceneRenderer());
  const [, , vbWidth, vbHeight] = viewBox;

  useEffect(() => {
    const svgEl = svgRef.current;
    const canvasEl = canvasRef.current;
    if (!svgEl || !canvasEl) return;

    const svg = svgRenderer.current;
    const canvasR = canvasRenderer.current;

    svg.mount(svgEl);
    canvasR.mount(canvasEl, vbWidth, vbHeight);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const dpr = window.devicePixelRatio || 1;
      canvasR.resize(width, height, dpr);
      canvasEl.style.width = `${width}px`;
      canvasEl.style.height = `${height}px`;
    });
    resizeObserver.observe(svgEl);

    return () => {
      resizeObserver.disconnect();
      svg.unmount();
      canvasR.unmount();
    };
  }, [vbWidth, vbHeight]);

  useImperativeHandle(
    ref,
    () => ({
      render(nodes) {
        svgRenderer.current.render(nodes);
        canvasRenderer.current.render(nodes);
      },
      getSvgRenderer() {
        return svgRenderer.current;
      },
    }),
    [],
  );

  return (
    <div className={className} style={{ position: 'relative', width: '100%', height: '100%' }}>
      <svg
        ref={svgRef}
        viewBox={viewBox.join(' ')}
        role="img"
        aria-label={ariaLabel}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
      {children}
    </div>
  );
});
