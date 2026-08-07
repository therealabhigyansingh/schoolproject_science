// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App.js';

/**
 * Render smoke tests: the closest automated substitute for "open it in a
 * browser" available in this environment (no interactive browser tool).
 * These mount the real app shell + catalog navigation + real sim views
 * through jsdom and assert they render without throwing.
 */
afterEach(() => {
  cleanup();
});

describe('App shell — catalog navigation', () => {
  it('renders the subject picker at the root route', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText('CBSE Class 10 Science', { selector: 'h1' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Physics/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Chemistry/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Biology/i })).toBeInTheDocument();
  });

  it('renders the chapter list for a subject', () => {
    render(
      <MemoryRouter initialEntries={['/subject/physics']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Ch 9\. Light/)).toBeInTheDocument();
    expect(screen.getByText(/Ch 11\. Electricity/)).toBeInTheDocument();
  });

  it('renders the simulation list for a chapter, distinguishing ready from planned', () => {
    render(
      <MemoryRouter initialEntries={['/subject/physics/ch9']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText('Concave & Convex Mirror Ray Diagram')).toBeInTheDocument();
    expect(screen.getAllByText('Ready to demonstrate').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Planned').length).toBeGreaterThan(0);
  });

  it('distinguishes ready from planned by more than colour', () => {
    // Roughly one boy in twelve in the room being taught cannot tell the green
    // chip from the grey one. Each badge carries its own icon, so the two
    // differ in shape as well as hue.
    render(
      <MemoryRouter initialEntries={['/subject/physics/ch9']}>
        <App />
      </MemoryRouter>,
    );
    const ready = screen.getAllByText('Ready to demonstrate')[0] as HTMLElement;
    const planned = screen.getAllByText('Planned')[0] as HTMLElement;
    expect(ready.querySelector('svg')).toBeTruthy();
    expect(planned.querySelector('svg')).toBeTruthy();
    expect(ready.querySelector('svg')?.innerHTML).not.toBe(planned.querySelector('svg')?.innerHTML);
  });

  it('renders a "planned" simulation as a stub page rather than 404ing', () => {
    render(
      <MemoryRouter initialEntries={['/sim/P-25']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText('Tyndall Effect')).toBeInTheDocument();
    expect(screen.getByText(/planned but not yet built/i)).toBeInTheDocument();
  });
});

describe('P-02 pilot (ray-optics-bench template)', () => {
  it('renders the optical bench, controls, readouts, and explanation without throwing', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/sim/P-02']}>
        <App />
      </MemoryRouter>,
    );

    expect(container.querySelector('svg[role="img"]')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Pause/i })).toBeInTheDocument(); // autoplay:true starts playing
    expect(screen.getByText('Image distance (v)')).toBeInTheDocument();
    expect(screen.getByText('Mirror type')).toBeInTheDocument();
    expect(screen.getByText('Explanation')).toBeInTheDocument();
  });

  it('updates when a parameter control changes', () => {
    const { getByLabelText } = render(
      <MemoryRouter initialEntries={['/sim/P-02']}>
        <App />
      </MemoryRouter>,
    );

    const objectDistanceSlider = getByLabelText('Object distance') as HTMLInputElement;
    fireEvent.change(objectDistanceSlider, { target: { value: '20' } });
    expect(objectDistanceSlider.value).toBe('20');
  });
});

describe('C-09 pilot (reaction-vessel-bench template)', () => {
  it('renders the beaker, reagent controls, and mixing does not throw', () => {
    const { container, getByRole } = render(
      <MemoryRouter initialEntries={['/sim/C-09']}>
        <App />
      </MemoryRouter>,
    );

    expect(container.querySelector('svg[role="img"]')).toBeTruthy();
    expect(screen.getByRole('slider', { name: /Sodium sulfate/ })).toBeInTheDocument();

    const mixButton = getByRole('button', { name: /Mix reagents/i });
    expect(() => fireEvent.click(mixButton)).not.toThrow();
  });
});

describe('A second reaction and a lens config prove the templates generalise', () => {
  it('C-08 (displacement) renders via the same reaction-vessel-bench template', () => {
    render(
      <MemoryRouter initialEntries={['/sim/C-08']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Iron filings/)).toBeInTheDocument();
  });

  it('P-10 (convex lens) renders via the same ray-optics-bench template', () => {
    render(
      <MemoryRouter initialEntries={['/sim/P-10']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText('Lens type')).toBeInTheDocument();
  });
});
