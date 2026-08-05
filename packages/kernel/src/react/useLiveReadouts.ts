import { useEffect, useReducer } from 'react';

/** Readout refresh rate. Fast enough to look live, slow enough to stay legible. */
const DEFAULT_READOUT_HZ = 10;

/**
 * Re-renders the calling component at a low fixed rate so probe readouts and
 * `describeState()` captions track a running simulation.
 *
 * `useSimulationLoop` deliberately drives the scene at 60 Hz *outside* React
 * (see its doc comment) — which means anything a component reads from the sim
 * during render, such as `sim.probes.getFormatted(...)`, is otherwise frozen
 * until some unrelated state change re-renders it. This hook is the seam for
 * that: React is refreshed ~10x a second rather than 60, because a number
 * changing faster than that is unreadable anyway, and the expensive per-frame
 * work stays where it belongs.
 *
 * Ticking unconditionally rather than only while playing is deliberate — a
 * paused simulation still needs its readouts to catch up after `stepOnce()`,
 * and re-rendering a control panel ten times a second is not a measurable cost.
 */
export function useLiveReadouts(hz: number = DEFAULT_READOUT_HZ): void {
  const [, tick] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    const id = setInterval(tick, 1000 / hz);
    return () => clearInterval(id);
  }, [hz]);
}
