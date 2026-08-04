import type { CatalogEntry } from '../types.js';

/** Ch 9 — Light: Reflection and Refraction. */
const CH9: CatalogEntry[] = [
  { id: 'P-01', chapterId: 'ch9', title: 'Laws of Reflection — Plane Mirror', tier: 'standard', status: 'available', ncertRef: 'Fig 9.1, §9.1', summary: 'A ray hits a plane mirror; angle of incidence equals angle of reflection, image is virtual, erect, same size.', template: 'ray-optics-bench' },
  { id: 'P-02', chapterId: 'ch9', title: 'Concave & Convex Mirror Ray Diagram', tier: 'showcase', status: 'available', ncertRef: 'Fig 9.7, Activity 9.5', summary: 'Drag the object through all six standard positions and watch the three principal rays construct the image live.', template: 'ray-optics-bench' },
  { id: 'P-03', chapterId: 'ch9', title: 'Convex Mirror Ray Diagram', tier: 'standard', status: 'available', ncertRef: '§9.2.1', summary: 'A convex mirror always forms a virtual, erect, diminished image — see why, for any object distance.', template: 'ray-optics-bench' },
  { id: 'P-04', chapterId: 'ch9', title: 'Mirror Formula & Magnification Explorer', tier: 'standard', status: 'planned', ncertRef: '§9.2.4', summary: '1/v + 1/u = 1/f explored as a live plot rather than a diagram.' },
  { id: 'P-05', chapterId: 'ch9', title: 'New Cartesian Sign Convention Trainer', tier: 'standard', status: 'planned', ncertRef: '§9.2.3', summary: 'Practice reading signed distances for mirrors and lenses.' },
  { id: 'P-06', chapterId: 'ch9', title: 'Focal Length by Distant Object Method', tier: 'standard', status: 'planned', ncertRef: 'Activity 9.2', summary: 'Estimate a concave mirror’s focal length from a distant object’s image.' },
  { id: 'P-07', chapterId: 'ch9', title: 'Refraction Through a Glass Slab', tier: 'standard', status: 'planned', ncertRef: '§9.3.1', summary: 'Lateral shift of a ray passing through a rectangular glass slab.' },
  { id: 'P-08', chapterId: 'ch9', title: 'Snell’s Law & Critical Angle', tier: 'standard', status: 'planned', ncertRef: '§9.3.2', summary: 'Refractive index, critical angle, and total internal reflection.' },
  { id: 'P-09', chapterId: 'ch9', title: 'Apparent Depth', tier: 'standard', status: 'planned', ncertRef: '§9.3.1', summary: 'Why a coin in a beaker of water looks closer than it is.' },
  { id: 'P-10', chapterId: 'ch9', title: 'Convex Lens Ray Diagram', tier: 'showcase', status: 'available', ncertRef: 'Fig 9.16, §9.3.4', summary: 'All six object positions for a convex lens, with the same solver-backed ray construction as the mirror sim.', template: 'ray-optics-bench' },
  { id: 'P-11', chapterId: 'ch9', title: 'Concave Lens Ray Diagram', tier: 'standard', status: 'available', ncertRef: 'Fig 9.17', summary: 'A concave lens always forms a virtual, erect, diminished image.', template: 'ray-optics-bench' },
  { id: 'P-12', chapterId: 'ch9', title: 'Lens Formula, Magnification & Power', tier: 'standard', status: 'planned', ncertRef: '§9.3.7, §9.3.8', summary: 'Power in dioptres as the reciprocal of focal length in metres.' },
  { id: 'P-13', chapterId: 'ch9', title: 'Lens/Mirror Combination Bench', tier: 'standard', status: 'planned', ncertRef: '§9.4', summary: 'Free-build bench combining mirrors and lenses.' },
];

/** Ch 10 — The Human Eye and the Colourful World. */
const CH10: CatalogEntry[] = [
  { id: 'P-14', chapterId: 'ch10', title: 'Human Eye Anatomy', tier: 'standard', status: 'planned', ncertRef: '§10.1', summary: 'Labelled cutaway of the human eye.' },
  { id: 'P-15', chapterId: 'ch10', title: 'Power of Accommodation', tier: 'standard', status: 'planned', ncertRef: '§10.1.1', summary: 'How the ciliary muscle changes lens curvature to focus.' },
  { id: 'P-16', chapterId: 'ch10', title: 'Myopia and its Correction', tier: 'standard', status: 'planned', ncertRef: '§10.2', summary: 'Concave lens correction for short-sightedness.' },
  { id: 'P-17', chapterId: 'ch10', title: 'Hypermetropia and its Correction', tier: 'standard', status: 'planned', ncertRef: '§10.2', summary: 'Convex lens correction for long-sightedness.' },
  { id: 'P-18', chapterId: 'ch10', title: 'Presbyopia / Bifocal Lens', tier: 'standard', status: 'planned', ncertRef: '§10.2', summary: 'Age-related loss of accommodation and bifocal correction.' },
  { id: 'P-19', chapterId: 'ch10', title: 'Refraction Through a Prism', tier: 'standard', status: 'planned', ncertRef: '§10.3', summary: 'Angle of deviation versus angle of incidence for a prism.', template: 'ray-optics-bench' },
  { id: 'P-20', chapterId: 'ch10', title: 'Dispersion of White Light', tier: 'standard', status: 'planned', ncertRef: 'Fig 10.5', summary: 'A glass prism splits white light into a spectrum.' },
  { id: 'P-21', chapterId: 'ch10', title: 'Recombination of the Spectrum', tier: 'standard', status: 'planned', ncertRef: 'Fig 10.6', summary: 'A second inverted prism recombines the spectrum into white light.' },
  { id: 'P-22', chapterId: 'ch10', title: 'Rainbow Formation', tier: 'showcase', status: 'planned', ncertRef: 'Fig 10.7-10.8', summary: 'Dispersion and total internal reflection inside a raindrop, scaled up to a sky-scale rainbow.' },
  { id: 'P-23', chapterId: 'ch10', title: 'Atmospheric Refraction — Twinkling Stars', tier: 'standard', status: 'planned', ncertRef: 'Fig 10.9', summary: 'Why stars appear to twinkle and shift position.' },
  { id: 'P-24', chapterId: 'ch10', title: 'Advanced Sunrise / Delayed Sunset', tier: 'standard', status: 'planned', ncertRef: 'Fig 10.10', summary: 'Atmospheric refraction makes the sun visible before actual sunrise.' },
  { id: 'P-25', chapterId: 'ch10', title: 'Tyndall Effect', tier: 'standard', status: 'planned', ncertRef: '§10.6.1', summary: 'Scattering of light by colloidal particles.' },
  { id: 'P-26', chapterId: 'ch10', title: 'Rayleigh Scattering — Blue Sky, Red Sunset', tier: 'showcase', status: 'planned', ncertRef: '§10.6.2', summary: 'Why the sky is blue and sunsets are red.' },
];

/** Ch 11 — Electricity. */
const CH11: CatalogEntry[] = [
  { id: 'P-27', chapterId: 'ch11', title: 'Free Circuit Builder', tier: 'showcase', status: 'planned', ncertRef: '§11.3', summary: 'Build a circuit from cells, resistors, a switch, ammeter and voltmeter.', template: 'circuit-board' },
  { id: 'P-28', chapterId: 'ch11', title: 'Ohm’s Law — Live V–I Graph', tier: 'showcase', status: 'planned', ncertRef: '§11.4, Activity 11.6', summary: 'V-I graph plotted live from the built circuit.', template: 'circuit-board' },
  { id: 'P-29', chapterId: 'ch11', title: 'Resistance vs Length, Area, Material', tier: 'standard', status: 'planned', ncertRef: '§11.5', summary: 'How a wire’s dimensions and material affect its resistance.' },
  { id: 'P-30', chapterId: 'ch11', title: 'Electron Drift in a Conductor', tier: 'standard', status: 'planned', ncertRef: '§11.1', summary: 'Visualising electron drift as current flows.' },
  { id: 'P-31', chapterId: 'ch11', title: 'Resistors in Series', tier: 'standard', status: 'planned', ncertRef: '§11.6.1', summary: 'Current stays constant, voltage divides.', template: 'circuit-board' },
  { id: 'P-32', chapterId: 'ch11', title: 'Resistors in Parallel', tier: 'standard', status: 'planned', ncertRef: '§11.6.2', summary: 'Voltage stays constant, current divides.', template: 'circuit-board' },
  { id: 'P-33', chapterId: 'ch11', title: 'Mixed Series-Parallel Network', tier: 'standard', status: 'planned', ncertRef: 'Fig 11.12', summary: 'A network combining series and parallel resistors.', template: 'circuit-board' },
  { id: 'P-34', chapterId: 'ch11', title: 'Heating Effect — H = I²Rt', tier: 'standard', status: 'planned', ncertRef: '§11.7', summary: 'A filament heating up under current, with a thermal readout.', template: 'circuit-board' },
  { id: 'P-35', chapterId: 'ch11', title: 'Fuse and Short Circuit', tier: 'standard', status: 'planned', ncertRef: '§11.7.1', summary: 'What happens when a circuit overloads.' },
  { id: 'P-36', chapterId: 'ch11', title: 'Electric Power & Energy Bill', tier: 'standard', status: 'planned', ncertRef: '§11.7.1', summary: 'Calculating power and energy cost in kWh.' },
];

/** Ch 12 — Magnetic Effects of Electric Current. */
const CH12: CatalogEntry[] = [
  { id: 'P-37', chapterId: 'ch12', title: 'Oersted’s Experiment', tier: 'standard', status: 'planned', ncertRef: 'Activity 12.1', summary: 'A compass deflects near a current-carrying wire.', template: 'field-viewer' },
  { id: 'P-38', chapterId: 'ch12', title: 'Bar Magnet Field Lines', tier: 'standard', status: 'planned', ncertRef: 'Fig 12.4', summary: 'Field lines around a bar magnet, probed with a movable compass.', template: 'field-viewer' },
  { id: 'P-39', chapterId: 'ch12', title: 'Field of a Straight Conductor', tier: 'standard', status: 'planned', ncertRef: '§12.2.1', summary: 'Right-hand thumb rule for a current-carrying wire.', template: 'field-viewer' },
  { id: 'P-40', chapterId: 'ch12', title: 'Field of a Circular Loop', tier: 'standard', status: 'planned', ncertRef: '§12.2.3', summary: 'Magnetic field pattern of a current loop.', template: 'field-viewer' },
  { id: 'P-41', chapterId: 'ch12', title: 'Solenoid Field & Electromagnet', tier: 'showcase', status: 'planned', ncertRef: '§12.2.4', summary: 'A solenoid behaves like a bar magnet; build an electromagnet.', template: 'field-viewer' },
  { id: 'P-42', chapterId: 'ch12', title: 'Force on a Current-Carrying Conductor', tier: 'standard', status: 'planned', ncertRef: 'Fig 12.13', summary: 'Fleming’s left-hand rule.' },
  { id: 'P-43', chapterId: 'ch12', title: 'DC Electric Motor', tier: 'showcase', status: 'planned', ncertRef: '§12.4', summary: 'A cutaway of a split-ring commutated DC motor.' },
  { id: 'P-44', chapterId: 'ch12', title: 'Electromagnetic Induction', tier: 'showcase', status: 'planned', ncertRef: '§12.5', summary: 'A magnet moved through a coil induces a current.' },
  { id: 'P-45', chapterId: 'ch12', title: 'AC / DC Generator', tier: 'standard', status: 'planned', ncertRef: '§12.5.1', summary: 'Output waveform of an AC vs DC generator.' },
  { id: 'P-46', chapterId: 'ch12', title: 'Domestic Wiring', tier: 'standard', status: 'planned', ncertRef: 'Fig 12.15', summary: 'Live/neutral/earth, MCB, and an earthing fault.' },
];

export const PHYSICS_CATALOG: readonly CatalogEntry[] = [...CH9, ...CH10, ...CH11, ...CH12];
