import { Icon } from './Icon.js';
import './SimCaption.css';

export interface SimCaptionProps {
  /**
   * What the simulation is doing right now, in its own words. Changes as it
   * runs. Optional: a plot has no state to narrate — it is a graph, and it is
   * already showing everything it knows.
   */
  state?: string;
  /** Fixed lines of "try this" — a config hint, a condition note, whatever the template has. */
  hints?: readonly (string | null | undefined)[];
}

/**
 * The line of text under a simulation's controls, and the hint under that.
 *
 * Every template had its own copy of this pair — the same two paragraphs at the
 * same two sizes in nine files — so changing how a demonstration talks to a
 * teacher meant nine edits and, in practice, meant it never changed. One
 * component instead, which is also the only way the emphasis stays consistent
 * between one simulation and the next.
 */
export function SimCaption({ state, hints = [] }: SimCaptionProps) {
  const shown = hints.filter((hint): hint is string => Boolean(hint));
  if (!state && shown.length === 0) return null;
  return (
    <div className="sci-caption">
      {state ? <p className="sci-caption__state">{state}</p> : null}
      {shown.map((hint) => (
        <p key={hint} className="sci-caption__hint">
          <Icon name="star" size={16} />
          <span>{hint}</span>
        </p>
      ))}
    </div>
  );
}
