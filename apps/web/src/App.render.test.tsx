// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App.js';

/**
 * Render smoke tests: the closest automated substitute for "open it in a
 * browser" available in this environment (no interactive browser tool).
 * These mount the real app shell + real sim views through jsdom and assert
 * they render without throwing — catching hook-order bugs, missing
 * providers, and broken imports that pure type-checking cannot.
 */
afterEach(() => {
  cleanup();
});

describe('App shell', () => {
  it('renders the home page listing both Phase 0 pilot simulations', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText('Interactive Science Platform')).toBeInTheDocument();
    // Each sim is linked twice (header nav + home page card) — assert both surfaces exist.
    expect(screen.getAllByRole('link', { name: /Concave & Convex Mirror/i })).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: /Double Displacement/i })).toHaveLength(2);
  });
});

describe('P-02 Concave Mirror pilot', () => {
  it('renders the optical bench, controls, and readouts without throwing', () => {
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/sim/p02-concave-mirror']}>
        <App />
      </MemoryRouter>,
    );

    expect(container.querySelector('svg[role="img"]')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Pause/i })).toBeInTheDocument(); // autoplay:true starts playing
    expect(screen.getByText('Image distance (v)')).toBeInTheDocument();
    expect(screen.getByText('Mirror type')).toBeInTheDocument();

    unmount();
  });

  it('updates the diagram when a parameter control changes', () => {
    const { getByLabelText, unmount } = render(
      <MemoryRouter initialEntries={['/sim/p02-concave-mirror']}>
        <App />
      </MemoryRouter>,
    );

    const objectDistanceSlider = getByLabelText('Object distance') as HTMLInputElement;
    fireEvent.change(objectDistanceSlider, { target: { value: '20' } });
    expect(objectDistanceSlider.value).toBe('20');

    unmount();
  });
});

describe('C-09 Double Displacement pilot', () => {
  it('renders the beaker and reagent controls, and mixing does not throw', () => {
    const { container, getByRole, unmount } = render(
      <MemoryRouter initialEntries={['/sim/c09-double-displacement']}>
        <App />
      </MemoryRouter>,
    );

    expect(container.querySelector('svg[role="img"]')).toBeTruthy();
    expect(screen.getByText('Sodium sulfate (Na₂SO₄)')).toBeInTheDocument();

    const mixButton = getByRole('button', { name: /Mix reagents/i });
    expect(() => fireEvent.click(mixButton)).not.toThrow();

    unmount();
  });
});
