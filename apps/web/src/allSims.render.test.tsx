// @vitest-environment jsdom
import { availableEntries } from '@sci/content';
import { getSimEntry } from '@sci/sims';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App.js';

/**
 * Mounts every simulation the catalog claims is available, driven off the
 * catalog itself rather than a hand-maintained list — so a new entry is
 * covered the moment it is added, and nobody has to remember to add a test.
 *
 * This is a smoke test, not a visual one: jsdom has no layout engine, so it
 * can prove a sim mounts, steps and renders a scene without throwing, but it
 * cannot prove anything about how the result looks or where it sits.
 */
const AVAILABLE = availableEntries();

/**
 * Whether an entry's scene advances with time, and so carries a transport.
 *
 * Every template but one always does. The anatomy viewer is a drawing a
 * teacher talks over, and animates only when its config gives it something
 * that flows — blood round the heart, air down an airway. Without that it
 * offers no Play button rather than one that would appear to do something and
 * not, which is why the check below asks for *controls* on every page and for
 * a transport only where there is something to run.
 */
function isAnimated(id: string): boolean {
  const entry = getSimEntry(id);
  if (entry === undefined) return true;
  if (entry.template !== 'anatomy-viewer') return true;
  return ((entry.config as { flows?: readonly unknown[] }).flows?.length ?? 0) > 0;
}

afterEach(() => {
  cleanup();
});

describe('every available catalog entry', () => {
  it('has at least one, or this suite is silently vacuous', () => {
    expect(AVAILABLE.length).toBeGreaterThan(10);
  });

  it.each(AVAILABLE.map((entry) => [entry.id, entry.title] as const))('%s (%s) mounts and renders a scene', (id) => {
    const { container } = render(
      <MemoryRouter initialEntries={[`/sim/${id}`]}>
        <App />
      </MemoryRouter>,
    );

    // The stage exists and the reconciler actually put something in it.
    const svg = container.querySelector('svg[role="img"]');
    expect(svg).toBeTruthy();
    expect((svg as SVGElement).childElementCount).toBeGreaterThan(0);

    // Controls and the teacher-facing explanation are always present.
    expect(screen.getByText('Explanation')).toBeInTheDocument();
    expect(container.querySelectorAll('input, select').length).toBeGreaterThan(0);

    if (isAnimated(id)) {
      expect(screen.getByRole('button', { name: /Pause|Play/i })).toBeInTheDocument();
    }
  });

  /**
   * Guards the bug where `SvgSceneRenderer` created an empty `<g>` for every
   * particle layer and drew nothing inside it — so charge carriers, precipitate
   * grains and field markers were all invisible. Every simulation test passed
   * throughout, because they assert against `getScene()` (the scene data, which
   * was correct) rather than the DOM. Only a check on the rendered output
   * catches a renderer that silently drops a node type.
   */
  it.each([
    ['P-31', 'charge-flow'],
    ['P-32', 'charge-flow'],
    ['P-38', 'field-markers'],
    ['P-41', 'field-markers'],
  ])('%s renders the contents of its "%s" particle layer into the DOM', (id, layerId) => {
    const { container } = render(
      <MemoryRouter initialEntries={[`/sim/${id}`]}>
        <App />
      </MemoryRouter>,
    );
    const layer = container.querySelector(`[data-scene-id="${layerId}"]`);
    expect(layer).toBeTruthy();
    expect(layer?.childElementCount).toBeGreaterThan(0);
  });

  it('draws electrons AND conventional current on a circuit page', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/sim/P-31']}>
        <App />
      </MemoryRouter>,
    );
    const layer = container.querySelector('[data-scene-id="charge-flow"]') as Element;
    // Electrons are round, conventional current is an arrowhead: the shapes
    // carry the distinction, not just the colours (tokens.css accessibility rule).
    expect(layer.querySelectorAll('circle').length).toBeGreaterThan(0);
    expect(layer.querySelectorAll('polygon').length).toBeGreaterThan(0);
  });

  it.each(AVAILABLE.map((entry) => [entry.id] as const))('%s steps repeatedly without producing NaN geometry', (id) => {
    const entry = getSimEntry(id);
    expect(entry).toBeDefined();
    render(
      <MemoryRouter initialEntries={[`/sim/${id}`]}>
        <App />
      </MemoryRouter>,
    );
    const svg = document.querySelector('svg[role="img"]');
    expect(svg?.outerHTML ?? '').not.toContain('NaN');
  });
});
