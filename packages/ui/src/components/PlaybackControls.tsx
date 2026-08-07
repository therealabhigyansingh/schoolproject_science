import type { SimulationLoopControls } from '@sci/kernel/react';
import { Button } from './Button.js';
import { Icon } from './Icon.js';

export interface PlaybackControlsProps {
  controls: SimulationLoopControls;
}

/**
 * Play/pause/step/reset — the step-frame button is the reduced-motion
 * affordance called for in PLAN.md §8: understanding is reachable one fixed
 * step at a time, with no continuous motion required.
 *
 * Play and Pause keep their word beside the symbol. The other two are icon-only
 * but carry a `title`, because they are the two a teacher uses least and
 * therefore the two most likely to be forgotten between one lesson and the next
 * — hovering has to answer "what does this one do?" without a click.
 *
 * None of them is the `primary` variant, even Play. Several templates put a
 * real action next to these — "Add the water", "Light the burner", "Mix
 * reagents" — and that is the button the lesson turns on. Two saturated blues
 * side by side is two answers to "what do I press?", which is one more than a
 * teacher standing in front of a class wants. Where a simulation autoplays,
 * Play is a control for something already happening rather than the way in.
 */
export function PlaybackControls({ controls }: PlaybackControlsProps) {
  return (
    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
      <Button variant="secondary" onClick={controls.toggle} aria-label={controls.playing ? 'Pause' : 'Play'}>
        <Icon name={controls.playing ? 'pause' : 'play'} size={18} />
        {controls.playing ? 'Pause' : 'Play'}
      </Button>
      <Button variant="secondary" icon onClick={controls.stepOnce} aria-label="Step one frame" title="Step one frame">
        <Icon name="step" size={18} />
      </Button>
      <Button variant="ghost" icon onClick={controls.reset} aria-label="Start over" title="Start over">
        <Icon name="reset" size={18} />
      </Button>
    </div>
  );
}
