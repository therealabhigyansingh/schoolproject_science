import { describe, expect, it } from 'vitest';
import { resolveTrackVisibility } from './track.js';
import type { AnnotationTrack } from './types.js';

const track: AnnotationTrack = {
  steps: [
    { id: 'stigma', time: 0, revealLabels: ['stigma-label'] },
    { id: 'tube', time: 2, revealArrows: ['pollen-tube'] },
    { id: 'ovule', time: 4, revealLabels: ['ovule-label'], revealArrows: ['fertilise'] },
  ],
};

describe('resolveTrackVisibility (story mode)', () => {
  it('reveals nothing before the first step', () => {
    const v = resolveTrackVisibility(track, -1);
    expect(v.labels.size).toBe(0);
    expect(v.arrows.size).toBe(0);
    expect(v.activeStep).toBeUndefined();
  });

  it('accumulates reveals as time advances past each step', () => {
    const atStart = resolveTrackVisibility(track, 0);
    expect([...atStart.labels]).toEqual(['stigma-label']);
    expect(atStart.arrows.size).toBe(0);

    const mid = resolveTrackVisibility(track, 2.5);
    expect([...mid.labels]).toEqual(['stigma-label']);
    expect([...mid.arrows]).toEqual(['pollen-tube']);

    const end = resolveTrackVisibility(track, 10);
    expect([...end.labels].sort()).toEqual(['ovule-label', 'stigma-label']);
    expect([...end.arrows].sort()).toEqual(['fertilise', 'pollen-tube']);
  });

  it('reports the active step as the latest step reached', () => {
    const v = resolveTrackVisibility(track, 3);
    expect(v.activeStep?.id).toBe('tube');
  });

  it('is order-independent with respect to unsorted step input', () => {
    const shuffledTrack: AnnotationTrack = { steps: [...track.steps].reverse() };
    const v = resolveTrackVisibility(shuffledTrack, 10);
    expect([...v.labels].sort()).toEqual(['ovule-label', 'stigma-label']);
  });
});
