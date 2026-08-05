import type { SimRegistryEntry } from './types.js';

/**
 * Syllabus items that are a *relation* rather than a picture, all against the
 * shared plot bench: the mirror and lens formulae, resistivity, and the
 * electricity bill. Each supplies its axes, its curves and its readouts.
 */

const num = (value: unknown, fallback: number): number => (typeof value === 'number' ? value : fallback);

/** Resistivities in ohm-metre (NCERT Table 11.2), scaled to 1e-8 for readable sliders. */
const RESISTIVITY_NANO_OHM_M: Record<string, number> = {
  silver: 1.6,
  copper: 1.62,
  aluminium: 2.63,
  tungsten: 5.2,
  iron: 10,
  nichrome: 100,
};

export const FORMULA_ENTRIES: Record<string, SimRegistryEntry> = {
  'P-04': {
    id: 'P-04',
    template: 'plot-bench',
    config: {
      id: 'P-04',
      title: 'Mirror Formula and Magnification',
      x: { label: 'Object distance u', unit: 'cm', min: -60, max: -1, zeroLine: true },
      y: { label: 'Image distance v', unit: 'cm', min: -60, max: 60, zeroLine: true },
      curves: [
        {
          id: 'v',
          label: 'Image distance v',
          colour: 'var(--brand-500, #2563eb)',
          // 1/v + 1/u = 1/f, solved for v. Undefined when the object sits
          // exactly at the focus: the reflected rays come out parallel and
          // no image forms at any finite distance.
          evaluate: (u, params) => {
            const f = num(params.f, -15);
            const denominator = 1 / f - 1 / u;
            return Math.abs(denominator) < 1e-6 ? null : 1 / denominator;
          },
        },
        {
          id: 'm',
          label: 'Magnification m (×10)',
          colour: 'var(--sci-positive-charge)',
          dashed: true,
          evaluate: (u, params) => {
            const f = num(params.f, -15);
            const denominator = 1 / f - 1 / u;
            if (Math.abs(denominator) < 1e-6) return null;
            const v = 1 / denominator;
            return (-v / u) * 10;
          },
        },
      ],
      controls: [{ key: 'f', label: 'Focal length f', unit: 'cm', min: -30, max: -5, default: -15, step: 0.5 }],
      cursor: { label: 'Object distance u', min: -60, max: -1, default: -30, step: 0.5 },
      readouts: [
        {
          id: 'v',
          label: 'Image distance v',
          unit: 'cm',
          compute: (params, u) => {
            const f = num(params.f, -15);
            const denominator = 1 / f - 1 / u;
            return Math.abs(denominator) < 1e-6 ? null : 1 / denominator;
          },
        },
        {
          id: 'm',
          label: 'Magnification m',
          compute: (params, u) => {
            const f = num(params.f, -15);
            const denominator = 1 / f - 1 / u;
            if (Math.abs(denominator) < 1e-6) return null;
            return -(1 / denominator) / u;
          },
        },
      ],
      hint: 'Distances follow the New Cartesian convention, so a concave mirror’s focal length is negative. The curve breaks where the object sits at the focus — no image forms there.',
    },
    explanation: {
      concept: 'The mirror formula relates the object distance, the image distance and the focal length of a spherical mirror. Plotted rather than drawn, the same relation shows what happens across every object position at once.',
      keyPoints: [
        '1/v + 1/u = 1/f, with all distances measured from the pole and signed by the New Cartesian convention.',
        'Distances measured against the incident light are negative, so u is always negative and a concave mirror’s f is too.',
        'As the object approaches the focus the image distance runs away to infinity — that is the break in the curve.',
        'Magnification m = −v/u: negative means a real, inverted image and positive means a virtual, erect one.',
        'Compare with the concave mirror ray diagram, which shows one object position at a time.',
      ],
      formula: '1/v + 1/u = 1/f      m = −v/u',
      ncertRef: 'NCERT Ch 9, §9.2.4',
    },
  },

  'P-12': {
    id: 'P-12',
    template: 'plot-bench',
    config: {
      id: 'P-12',
      title: 'Lens Formula, Magnification and Power',
      x: { label: 'Object distance u', unit: 'cm', min: -60, max: -1, zeroLine: true },
      y: { label: 'Image distance v', unit: 'cm', min: -60, max: 60, zeroLine: true },
      curves: [
        {
          id: 'v',
          label: 'Image distance v',
          colour: 'var(--brand-500, #2563eb)',
          // 1/v − 1/u = 1/f. Note the sign difference from the mirror formula.
          evaluate: (u, params) => {
            const f = num(params.f, 15);
            const denominator = 1 / f + 1 / u;
            return Math.abs(denominator) < 1e-6 ? null : 1 / denominator;
          },
        },
      ],
      controls: [{ key: 'f', label: 'Focal length f', unit: 'cm', min: -30, max: 30, default: 15, step: 0.5 }],
      cursor: { label: 'Object distance u', min: -60, max: -1, default: -30, step: 0.5 },
      readouts: [
        {
          id: 'v',
          label: 'Image distance v',
          unit: 'cm',
          compute: (params, u) => {
            const f = num(params.f, 15);
            const denominator = 1 / f + 1 / u;
            return Math.abs(denominator) < 1e-6 ? null : 1 / denominator;
          },
        },
        {
          id: 'm',
          label: 'Magnification m',
          compute: (params, u) => {
            const f = num(params.f, 15);
            const denominator = 1 / f + 1 / u;
            if (Math.abs(denominator) < 1e-6) return null;
            return 1 / denominator / u;
          },
        },
        {
          id: 'power',
          label: 'Power',
          unit: 'D',
          digits: 2,
          // Dioptres are the reciprocal of the focal length in METRES, which
          // is the step this calculation exists to make explicit.
          compute: (params) => {
            const f = num(params.f, 15);
            return Math.abs(f) < 1e-6 ? null : 100 / f;
          },
        },
      ],
      hint: 'Drag the focal length through zero to swap between a convex (positive) and a concave (negative) lens, and watch the power change sign with it.',
    },
    explanation: {
      concept: 'The lens formula relates object distance, image distance and focal length for a thin lens. The power of a lens is a second way of stating the same focal length, in units that add up simply when lenses are combined.',
      keyPoints: [
        '1/v − 1/u = 1/f — note the minus sign, where the mirror formula has a plus.',
        'Magnification m = v/u for a lens, again without the minus sign the mirror formula carries.',
        'Power P = 1/f with f in metres, measured in dioptres (D). A 20 cm convex lens is +5 D.',
        'A converging (convex) lens has positive power; a diverging (concave) lens has negative power.',
        'Powers of lenses in contact simply add, which is why opticians prescribe in dioptres.',
      ],
      formula: '1/v − 1/u = 1/f      m = v/u      P = 1/f (metres)',
      ncertRef: 'NCERT Ch 9, §9.3.7-9.3.8',
    },
  },

  'P-29': {
    id: 'P-29',
    template: 'plot-bench',
    config: {
      id: 'P-29',
      title: 'Resistance versus Length, Area and Material',
      x: { label: 'Length of wire', unit: 'm', min: 0, max: 10 },
      // Nichrome is sixty times copper, so the axis has to follow the choice of
      // material — otherwise either nichrome runs off the top or copper lies
      // flat along the bottom with nothing to read.
      y: { label: 'Resistance', unit: 'Ω', min: 0, max: 0.5, grows: true },
      curves: [
        {
          id: 'r',
          label: 'Resistance',
          colour: 'var(--brand-500, #2563eb)',
          // R = rho * L / A, with rho in units of 1e-8 ohm-metre and A in mm^2.
          evaluate: (length, params) => {
            const material = typeof params.material === 'string' ? params.material : 'copper';
            const rho = RESISTIVITY_NANO_OHM_M[material] ?? 1.62;
            const area = num(params.area, 0.5);
            return area <= 0 ? null : (rho * length) / (area * 100);
          },
        },
      ],
      controls: [
        {
          kind: 'select',
          key: 'material',
          label: 'Material',
          options: [
            { value: 'silver', label: 'Silver (best conductor)' },
            { value: 'copper', label: 'Copper' },
            { value: 'aluminium', label: 'Aluminium' },
            { value: 'tungsten', label: 'Tungsten (lamp filament)' },
            { value: 'iron', label: 'Iron' },
            { value: 'nichrome', label: 'Nichrome (heating element)' },
          ],
          default: 'copper',
        },
        { key: 'area', label: 'Cross-section area', unit: 'mm²', min: 0.1, max: 3, default: 0.5, step: 0.1 },
      ],
      cursor: { label: 'Length', min: 0, max: 10, default: 5, step: 0.5 },
      readouts: [
        {
          id: 'resistance',
          label: 'Resistance',
          unit: 'Ω',
          digits: 3,
          compute: (params, length) => {
            const material = typeof params.material === 'string' ? params.material : 'copper';
            const rho = RESISTIVITY_NANO_OHM_M[material] ?? 1.62;
            const area = num(params.area, 0.5);
            return area <= 0 ? null : (rho * length) / (area * 100);
          },
        },
      ],
      hint: 'Switch to nichrome and watch the line jump: that is why heating elements are made of it and connecting wires are not.',
    },
    explanation: {
      concept: 'A wire’s resistance depends on what it is made of and on its shape: directly on its length, inversely on its area of cross-section.',
      keyPoints: [
        'R = ρL/A, where ρ is the resistivity — a property of the material alone, not of the particular wire.',
        'Double the length and the resistance doubles: the line through the origin is straight.',
        'Double the area and the resistance halves, which is why thick wires are used for heavy currents.',
        'Nichrome’s resistivity is about 60 times copper’s, so it heats up strongly — ideal for a heater, useless for a connecting lead.',
        'Resistivity also rises with temperature for metals, which is why Ohm’s law is stated at constant temperature.',
      ],
      formula: 'R = ρL/A',
      ncertRef: 'NCERT Ch 11, §11.5, Table 11.2',
    },
  },

  'P-36': {
    id: 'P-36',
    template: 'plot-bench',
    config: {
      id: 'P-36',
      title: 'Electric Power and the Energy Bill',
      x: { label: 'Hours used per day', unit: 'h', min: 0, max: 12 },
      // A 2 kW heater on an expensive tariff runs to five figures a month while
      // a 10 W lamp costs a few rupees, so the axis has to follow the sliders.
      y: { label: 'Cost per month', unit: '₹', min: 0, max: 900, grows: true },
      curves: [
        {
          id: 'cost',
          label: 'Monthly cost',
          colour: 'var(--brand-500, #2563eb)',
          // kWh = W/1000 x hours x 30 days; cost = kWh x tariff.
          evaluate: (hours, params) => ((num(params.watts, 1000) / 1000) * hours * 30 * num(params.tariff, 8)),
        },
      ],
      controls: [
        { key: 'watts', label: 'Appliance power', unit: 'W', min: 10, max: 2000, default: 1000, step: 10 },
        { key: 'tariff', label: 'Tariff', unit: '₹/kWh', min: 2, max: 15, default: 8, step: 0.5 },
      ],
      cursor: { label: 'Hours per day', min: 0, max: 12, default: 4, step: 0.5 },
      readouts: [
        {
          id: 'kwhPerDay',
          label: 'Energy per day',
          unit: 'kWh',
          digits: 2,
          compute: (params, hours) => (num(params.watts, 1000) / 1000) * hours,
        },
        {
          id: 'kwhPerMonth',
          label: 'Energy per month',
          unit: 'kWh',
          digits: 1,
          compute: (params, hours) => (num(params.watts, 1000) / 1000) * hours * 30,
        },
        {
          id: 'cost',
          label: 'Cost per month',
          unit: '₹',
          digits: 0,
          compute: (params, hours) => (num(params.watts, 1000) / 1000) * hours * 30 * num(params.tariff, 8),
        },
      ],
      hint: 'One unit on an electricity bill is one kilowatt-hour: a 1000 W appliance running for one hour.',
    },
    explanation: {
      concept: 'Electrical energy is charged for in kilowatt-hours, not joules. A kilowatt-hour — one "unit" on the bill — is the energy a 1000 W appliance uses in one hour.',
      keyPoints: [
        'P = VI = I²R = V²/R — three forms of the same relation, useful in different situations.',
        'Energy = power × time. In bill units: kWh = (watts ÷ 1000) × hours.',
        '1 kWh = 3.6 × 10⁶ J, which is why the joule is impractical for a household bill.',
        'A high-power appliance used briefly can cost less than a low-power one left on all day — set the sliders and compare.',
        'This is the practical reason for choosing efficient appliances: the cost is the area under this line.',
      ],
      formula: 'P = VI      E = Pt      1 kWh = 3.6 × 10⁶ J',
      ncertRef: 'NCERT Ch 11, §11.7.1',
    },
  },
};
