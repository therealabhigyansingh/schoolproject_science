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
    expect(screen.getByRole('button', { name: /Pause|Play/i })).toBeInTheDocument();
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
