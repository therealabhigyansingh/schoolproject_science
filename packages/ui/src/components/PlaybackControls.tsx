import type { SimulationLoopControls } from '@sci/kernel/react';
import { Button } from './Button.js';

export interface PlaybackControlsProps {
  controls: SimulationLoopControls;
}

/**
 * Play/pause/step/reset — the step-frame button is the reduced-motion
 * affordance called for in PLAN.md §8: understanding is reachable one fixed
 * step at a time, with no continuous motion required.
 */
export function PlaybackControls({ controls }: PlaybackControlsProps) {
  return (
    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
      <Button variant="primary" onClick={controls.toggle} aria-label={controls.playing ? 'Pause' : 'Play'}>
        {controls.playing ? '⏸ Pause' : '▶ Play'}
      </Button>
      <Button variant="secondary" icon onClick={controls.stepOnce} aria-label="Step one frame" title="Step one frame">
        ⏭
      </Button>
      <Button variant="ghost" icon onClick={controls.reset} aria-label="Reset simulation" title="Reset simulation">
        ⟲
      </Button>
    </div>
  );
}
