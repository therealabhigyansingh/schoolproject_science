import type { AnnotationStep, AnnotationTrack } from './types.js';

export interface ResolvedVisibility {
  readonly arrows: ReadonlySet<string>;
  readonly labels: ReadonlySet<string>;
  readonly highlightedAnchors: ReadonlySet<string>;
  readonly activeStep: AnnotationStep | undefined;
}

/**
 * "Story mode" (PLAN.md §4.7, §5.4): reveals accumulate as the timeline
 * advances past each step's time — step 3 shows everything steps 1 and 2
 * revealed, plus its own. This is what makes a sequenced instructional
 * overlay pure data (a track authored once) rather than bespoke
 * per-simulation sequencing code.
 */
export function resolveTrackVisibility(track: AnnotationTrack, currentTime: number): ResolvedVisibility {
  const arrows = new Set<string>();
  const labels = new Set<string>();
  const highlightedAnchors = new Set<string>();
  let activeStep: AnnotationStep | undefined;

  const sorted = [...track.steps].sort((a, b) => a.time - b.time);
  for (const step of sorted) {
    if (step.time > currentTime + 1e-9) break;
    activeStep = step;
    for (const id of step.revealArrows ?? []) arrows.add(id);
    for (const id of step.revealLabels ?? []) labels.add(id);
    for (const id of step.highlightAnchors ?? []) highlightedAnchors.add(id);
  }

  return { arrows, labels, highlightedAnchors, activeStep };
}
