// Shared Vitest setup. Applies to every test file (node and jsdom
// environments alike) — the polyfills below are no-ops outside jsdom since
// `window`/`globalThis.ResizeObserver` etc. simply won't be touched by
// non-component tests.
import '@testing-library/jest-dom/vitest';

if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  // @ts-expect-error -- test-environment polyfill, not a spec-complete implementation
  globalThis.ResizeObserver = ResizeObserverStub;
}

// jsdom has no canvas backend and logs a noisy (but harmless) "not
// implemented" error on getContext('2d') — CanvasSceneRenderer already
// handles a null context gracefully (it's the intended particle-layer
// fallback path when Canvas truly isn't available), so quiet it here rather
// than let every render-smoke test print a stack trace for expected behaviour.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
}

if (typeof globalThis.requestAnimationFrame === 'undefined') {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback): number =>
    setTimeout(() => callback(performance.now()), 16) as unknown as number;
  globalThis.cancelAnimationFrame = (handle: number): void => clearTimeout(handle);
}
