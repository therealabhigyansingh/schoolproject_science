import { Panel } from './Panel.js';
import './ExplanationPanel.css';

export interface Explanation {
  /** 1-2 sentence plain-language summary. */
  readonly concept: string;
  /** 3-5 bullets a teacher can read aloud. */
  readonly keyPoints: readonly string[];
  readonly formula?: string;
  readonly ncertRef: string;
}

export interface ExplanationPanelProps {
  explanation: Explanation;
}

/**
 * The one reusable "read the explanation" component (PLAN.md §6.7),
 * rendered next to every catalog entry regardless of which template built
 * it — a shared component instead of a per-simulation content page.
 */
export function ExplanationPanel({ explanation }: ExplanationPanelProps) {
  return (
    <Panel title="Explanation">
      <div className="sci-explanation">
        <p className="sci-explanation__concept">{explanation.concept}</p>
        {explanation.formula ? <div className="sci-explanation__formula">{explanation.formula}</div> : null}
        <ul className="sci-explanation__points">
          {explanation.keyPoints.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <p className="sci-explanation__ref">NCERT reference: {explanation.ncertRef}</p>
      </div>
    </Panel>
  );
}
