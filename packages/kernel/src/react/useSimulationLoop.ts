import { useEffect, useRef, useState } from 'react';
import { FixedStepLoop } from '../loop/FixedStepLoop.js';
import { RafDriver } from '../loop/RafDriver.js';
import type { ParamSchema } from '../params/types.js';
import type { SimulationEngine } from '../sim/SimulationEngine.js';
import type { SceneStageHandle } from './SceneStage.js';

export interface UseSimulationLoopOptions {
  simHz?: number;
  /** Start playing immediately on mount. Defaults to true. */
  autoplay?: boolean;
}

export interface SimulationLoopControls {
  playing: boolean;
  play(): void;
  pause(): void;
  toggle(): void;
  /** Runs a single fixed step while paused — the step-frame affordance for prefers-reduced-motion (PLAN.md §8). */
  stepOnce(): void;
  reset(): void;
}

/**
 * Wires a `SimulationEngine` to a browser rAF loop and a `SceneStage`
 * imperative handle (PLAN.md §4.1, §4.5). This hook is the ONLY place a
 * simulation's `step()`/`getScene()` are called from a live page — it
 * intentionally does not put per-frame state into React, so mounting it
 * costs one `useEffect` and zero re-renders while playing.
 */
export function useSimulationLoop<S extends ParamSchema, TState>(
  sim: SimulationEngine<S, TState>,
  stageRef: React.RefObject<SceneStageHandle | null>,
  options: UseSimulationLoopOptions = {},
): SimulationLoopControls {
  const { simHz = 120, autoplay = true } = options;
  const [playing, setPlaying] = useState(autoplay);
  const driverRef = useRef<RafDriver | null>(null);
  const loopRef = useRef<FixedStepLoop | null>(null);

  useEffect(() => {
    const loop = new FixedStepLoop({
      simHz,
      onStep: (dt) => sim.step(dt),
    });
    loopRef.current = loop;

    const driver = new RafDriver(loop, (alpha) => {
      stageRef.current?.render(sim.getScene(alpha));
    });
    driverRef.current = driver;

    // Render one frame immediately so the stage is never blank pre-mount-effect-order.
    stageRef.current?.render(sim.getScene(0));

    if (autoplay) driver.start();

    return () => {
      driver.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sim/stageRef are stable identities owned by the caller
  }, [simHz]);

  return {
    playing,
    play() {
      driverRef.current?.start();
      setPlaying(true);
    },
    pause() {
      driverRef.current?.stop();
      setPlaying(false);
    },
    toggle() {
      if (playing) {
        driverRef.current?.stop();
        setPlaying(false);
      } else {
        driverRef.current?.start();
        setPlaying(true);
      }
    },
    stepOnce() {
      driverRef.current?.stop();
      setPlaying(false);
      loopRef.current?.runSteps(1);
      stageRef.current?.render(sim.getScene(0));
    },
    reset() {
      sim.reset();
      loopRef.current?.reset();
      stageRef.current?.render(sim.getScene(0));
    },
  };
}
