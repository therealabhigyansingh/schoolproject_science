import type { ElementSolution, PlacedComponent, Point } from '@sci/engine-physics';
import type { SceneNode } from '@sci/kernel';

/**
 * Schematic symbols (PLAN.md §6.3). One builder per component type, matching
 * the conventions NCERT Ch 11 draws with — a rectangle for a resistor, not the
 * zigzag used in some other curricula — so what a class sees here is what they
 * will be asked to draw in an exam.
 *
 * Every builder takes a `PlacedComponent` from the layout engine and returns
 * scene nodes; none of them know where they sit in the circuit or what the
 * simulation is doing. Adding a component type is a case here plus a symbol.
 */

const STROKE = 'var(--sci-circuit-wire, #334155)';
const BODY_FILL = 'var(--surface-raised, #ffffff)';

/** Saturating brightness curve: no config needed, and never leaves [0, 1). */
export function bulbBrightness(powerW: number): number {
  if (!Number.isFinite(powerW) || powerW <= 0) return 0;
  return 1 - Math.exp(-powerW / 2);
}

function valueLabel(placed: PlacedComponent): SceneNode[] {
  const { component, centre, height } = placed;
  const parts: string[] = [];
  if (component.label) parts.push(component.label);
  if ((component.type === 'resistor' || component.type === 'bulb') && component.ohms !== undefined) {
    parts.push(`${Number(component.ohms.toFixed(2))} Ω`);
  }
  if (parts.length === 0) return [];
  return [
    {
      type: 'text',
      id: `sym-${placed.id}-label`,
      x: centre.x,
      y: centre.y - height / 2 - 8,
      text: parts.join('  '),
      fontSize: 11,
      fill: 'var(--text-secondary)',
      textAnchor: 'middle',
    },
  ];
}

function resistorSymbol(placed: PlacedComponent): SceneNode[] {
  const { centre, width, height } = placed;
  return [
    {
      type: 'rect',
      id: `sym-${placed.id}-body`,
      x: centre.x - width / 2,
      y: centre.y - height / 2,
      width,
      height,
      rx: 2,
      fill: BODY_FILL,
      stroke: STROKE,
      strokeWidth: 2,
    },
  ];
}

function bulbSymbol(placed: PlacedComponent, solution: ElementSolution | undefined): SceneNode[] {
  const { centre, height } = placed;
  const r = height / 2 + 3;
  const brightness = bulbBrightness(solution?.powerW ?? 0);
  return [
    // A halo that grows and strengthens with power — the visible form of I²R.
    {
      type: 'circle',
      id: `sym-${placed.id}-glow`,
      cx: centre.x,
      cy: centre.y,
      r: r + 10 * brightness,
      fill: 'var(--sci-glow, #fbbf24)',
      opacity: 0.55 * brightness,
    },
    {
      type: 'circle',
      id: `sym-${placed.id}-body`,
      cx: centre.x,
      cy: centre.y,
      r,
      fill: BODY_FILL,
      stroke: STROKE,
      strokeWidth: 2,
    },
    // The filament cross, brightening from cold grey to hot yellow.
    {
      type: 'path',
      id: `sym-${placed.id}-filament`,
      d: `M ${centre.x - r * 0.7} ${centre.y - r * 0.7} L ${centre.x + r * 0.7} ${centre.y + r * 0.7} M ${centre.x + r * 0.7} ${centre.y - r * 0.7} L ${centre.x - r * 0.7} ${centre.y + r * 0.7}`,
      stroke: brightness > 0.02 ? 'var(--sci-glow, #f59e0b)' : STROKE,
      strokeWidth: 1.5 + brightness,
      fill: 'none',
    },
  ];
}

function switchSymbol(placed: PlacedComponent): SceneNode[] {
  const { centre, width } = placed;
  const left = { x: centre.x - width / 2, y: centre.y };
  const right = { x: centre.x + width / 2, y: centre.y };
  const closed = placed.component.closed !== false;
  // The blade pivots on the left contact: flat when closed, lifted when open.
  const bladeEnd = closed ? right : { x: right.x - 4, y: centre.y - 16 };
  return [
    { type: 'circle', id: `sym-${placed.id}-pivot`, cx: left.x, cy: left.y, r: 3, fill: STROKE },
    { type: 'circle', id: `sym-${placed.id}-contact`, cx: right.x, cy: right.y, r: 3, fill: closed ? STROKE : 'none', stroke: STROKE, strokeWidth: 1.5 },
    {
      type: 'line',
      id: `sym-${placed.id}-blade`,
      x1: left.x,
      y1: left.y,
      x2: bladeEnd.x,
      y2: bladeEnd.y,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
  ];
}

function meterSymbol(placed: PlacedComponent, letter: string): SceneNode[] {
  const { centre, height } = placed;
  const r = height / 2 + 4;
  return [
    { type: 'circle', id: `sym-${placed.id}-body`, cx: centre.x, cy: centre.y, r, fill: BODY_FILL, stroke: STROKE, strokeWidth: 2 },
    {
      type: 'text',
      id: `sym-${placed.id}-letter`,
      x: centre.x,
      y: centre.y + 4,
      text: letter,
      fontSize: 13,
      fontWeight: 600,
      fill: 'var(--text-primary)',
      textAnchor: 'middle',
    },
  ];
}

export function componentSymbol(placed: PlacedComponent, solution: ElementSolution | undefined): SceneNode[] {
  const body = (() => {
    switch (placed.component.type) {
      case 'resistor':
        return resistorSymbol(placed);
      case 'bulb':
        return bulbSymbol(placed, solution);
      case 'switch':
        return switchSymbol(placed);
      case 'ammeter':
        return meterSymbol(placed, 'A');
      case 'voltmeter':
        return meterSymbol(placed, 'V');
    }
  })();
  return [...body, ...valueLabel(placed)];
}

/** The cell/battery that sits in the return wire. Long plate positive, short plate negative. */
export function cellSymbol(centre: Point, emfV: number): SceneNode[] {
  const gap = 7;
  return [
    { type: 'line', id: 'cell-long', x1: centre.x - gap, y1: centre.y - 14, x2: centre.x - gap, y2: centre.y + 14, stroke: STROKE, strokeWidth: 2.5 },
    { type: 'line', id: 'cell-short', x1: centre.x + gap, y1: centre.y - 7, x2: centre.x + gap, y2: centre.y + 7, stroke: STROKE, strokeWidth: 5 },
    {
      type: 'text',
      id: 'cell-label',
      x: centre.x,
      y: centre.y + 32,
      text: `${Number(emfV.toFixed(2))} V`,
      fontSize: 12,
      fontWeight: 600,
      fill: 'var(--text-secondary)',
      textAnchor: 'middle',
    },
  ];
}
