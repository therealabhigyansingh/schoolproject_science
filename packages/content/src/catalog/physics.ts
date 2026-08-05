import type { CatalogEntry } from '../types.js';

/** Ch 9 — Light: Reflection and Refraction. */
const CH9: CatalogEntry[] = [
  { id: 'P-01', chapterId: 'ch9', title: 'Laws of Reflection — Plane Mirror', tier: 'standard', status: 'available', ncertRef: 'Fig 9.1, §9.1', summary: 'A ray hits a plane mirror; angle of incidence equals angle of reflection, image is virtual, erect, same size.', template: 'ray-optics-bench' },
  { id: 'P-02', chapterId: 'ch9', title: 'Concave & Convex Mirror Ray Diagram', tier: 'showcase', status: 'available', ncertRef: 'Fig 9.7, Activity 9.5', summary: 'Drag the object through all six standard positions and watch the three principal rays construct the image live.', template: 'ray-optics-bench' },
  { id: 'P-03', chapterId: 'ch9', title: 'Convex Mirror Ray Diagram', tier: 'standard', status: 'available', ncertRef: '§9.2.1', summary: 'A convex mirror always forms a virtual, erect, diminished image — see why, for any object distance.', template: 'ray-optics-bench' },
  { id: 'P-04', chapterId: 'ch9', title: 'Mirror Formula and Magnification', tier: 'standard', status: 'available', ncertRef: '§9.2.4', summary: '1/v + 1/u = 1/f explored as a live plot rather than a diagram.', template: 'plot-bench' },
  { id: 'P-05', chapterId: 'ch9', title: 'New Cartesian Sign Convention Trainer', tier: 'standard', status: 'planned', ncertRef: '§9.2.3', summary: 'Practice reading signed distances for mirrors and lenses.' },
  { id: 'P-06', chapterId: 'ch9', title: 'Focal Length by Distant Object Method', tier: 'standard', status: 'planned', ncertRef: 'Activity 9.2', summary: 'Estimate a concave mirror’s focal length from a distant object’s image.' },
  { id: 'P-07', chapterId: 'ch9', title: 'Refraction Through a Glass Slab', tier: 'standard', status: 'available', ncertRef: '§9.3.1', summary: 'Lateral shift of a ray passing through a rectangular glass slab, with the emergent ray parallel to the incident one.', template: 'refraction-bench' },
  { id: 'P-08', chapterId: 'ch9', title: 'Snell’s Law, Critical Angle and Total Internal Reflection', tier: 'standard', status: 'available', ncertRef: '§9.3.2', summary: 'Refractive index, critical angle, and why light cannot escape a dense medium beyond it.', template: 'refraction-bench' },
  { id: 'P-09', chapterId: 'ch9', title: 'Apparent Depth — the Coin in the Beaker', tier: 'standard', status: 'available', ncertRef: '§9.3.1', summary: 'Why a coin in a beaker of water looks closer to the surface than it is.', template: 'refraction-bench' },
  { id: 'P-10', chapterId: 'ch9', title: 'Convex Lens Ray Diagram', tier: 'showcase', status: 'available', ncertRef: 'Fig 9.16, §9.3.4', summary: 'All six object positions for a convex lens, with the same solver-backed ray construction as the mirror sim.', template: 'ray-optics-bench' },
  { id: 'P-11', chapterId: 'ch9', title: 'Concave Lens Ray Diagram', tier: 'standard', status: 'available', ncertRef: 'Fig 9.17', summary: 'A concave lens always forms a virtual, erect, diminished image.', template: 'ray-optics-bench' },
  { id: 'P-12', chapterId: 'ch9', title: 'Lens Formula, Magnification and Power', tier: 'standard', status: 'available', ncertRef: '§9.3.7, §9.3.8', summary: 'Power in dioptres as the reciprocal of focal length in metres.', template: 'plot-bench' },
  { id: 'P-13', chapterId: 'ch9', title: 'Lens/Mirror Combination Bench', tier: 'standard', status: 'planned', ncertRef: '§9.4', summary: 'Free-build bench combining mirrors and lenses.' },
];

/** Ch 10 — The Human Eye and the Colourful World. */
const CH10: CatalogEntry[] = [
  { id: 'P-14', chapterId: 'ch10', title: 'The Human Eye', tier: 'standard', status: 'available', ncertRef: '§10.1', summary: 'Labelled diagram of the human eye, with light forming a real inverted image on the retina.', template: 'eye-bench' },
  { id: 'P-15', chapterId: 'ch10', title: 'Power of Accommodation', tier: 'standard', status: 'available', ncertRef: '§10.1.1', summary: 'How the ciliary muscle changes lens power to keep the image on the retina.', template: 'eye-bench' },
  { id: 'P-16', chapterId: 'ch10', title: 'Myopia and its Correction', tier: 'standard', status: 'available', ncertRef: '§10.2', summary: 'Distant objects focus in front of the retina; a concave lens pushes the image back.', template: 'eye-bench' },
  { id: 'P-17', chapterId: 'ch10', title: 'Hypermetropia and its Correction', tier: 'standard', status: 'available', ncertRef: '§10.2', summary: 'Near objects focus behind the retina; a convex lens brings the image forward.', template: 'eye-bench' },
  { id: 'P-18', chapterId: 'ch10', title: 'Presbyopia and the Bifocal Lens', tier: 'standard', status: 'available', ncertRef: '§10.2', summary: 'Age-related loss of accommodation, and why bifocals have two halves.', template: 'eye-bench' },
  { id: 'P-19', chapterId: 'ch10', title: 'Refraction Through a Prism', tier: 'standard', status: 'available', ncertRef: '§10.3', summary: 'Angle of deviation for a prism, and how it grows with the refracting angle.', template: 'refraction-bench' },
  { id: 'P-20', chapterId: 'ch10', title: 'Dispersion of White Light', tier: 'standard', status: 'available', ncertRef: 'Fig 10.5', summary: 'A glass prism splits white light into a spectrum, violet deviated most.', template: 'refraction-bench' },
  { id: 'P-21', chapterId: 'ch10', title: 'Recombination of the Spectrum', tier: 'standard', status: 'available', ncertRef: 'Fig 10.6', summary: 'A second inverted prism recombines the spectrum into white light.', template: 'refraction-bench' },
  { id: 'P-22', chapterId: 'ch10', title: 'Rainbow Formation in a Raindrop', tier: 'showcase', status: 'available', ncertRef: 'Fig 10.7-10.8', summary: 'Dispersion and internal reflection inside a single raindrop, and why the bow appears at one angle.', template: 'refraction-bench' },
  { id: 'P-23', chapterId: 'ch10', title: 'Atmospheric Refraction — Twinkling Stars', tier: 'standard', status: 'planned', ncertRef: 'Fig 10.9', summary: 'Why stars appear to twinkle and shift position.' },
  { id: 'P-24', chapterId: 'ch10', title: 'Advanced Sunrise / Delayed Sunset', tier: 'standard', status: 'planned', ncertRef: 'Fig 10.10', summary: 'Atmospheric refraction makes the sun visible before actual sunrise.' },
  { id: 'P-25', chapterId: 'ch10', title: 'Tyndall Effect', tier: 'standard', status: 'planned', ncertRef: '§10.6.1', summary: 'Scattering of light by colloidal particles.' },
  { id: 'P-26', chapterId: 'ch10', title: 'Rayleigh Scattering — Blue Sky, Red Sunset', tier: 'showcase', status: 'planned', ncertRef: '§10.6.2', summary: 'Why the sky is blue and sunsets are red.' },
];

/** Ch 11 — Electricity. */
const CH11: CatalogEntry[] = [
  { id: 'P-27', chapterId: 'ch11', title: 'Circuit Bench — Ammeter, Voltmeter and Switch', tier: 'showcase', status: 'available', ncertRef: '§11.3', summary: 'Why an ammeter goes in series and a voltmeter goes in parallel, on a live circuit with both fitted.', template: 'circuit-board' },
  { id: 'P-28', chapterId: 'ch11', title: 'Ohm’s Law — Current versus Voltage', tier: 'showcase', status: 'available', ncertRef: '§11.4, Activity 11.6', summary: 'Sweep the cell voltage and watch the current rise in exact proportion.', template: 'circuit-board' },
  { id: 'P-29', chapterId: 'ch11', title: 'Resistance versus Length, Area and Material', tier: 'standard', status: 'available', ncertRef: '§11.5', summary: 'How a wire’s dimensions and material affect its resistance.', template: 'plot-bench' },
  { id: 'P-30', chapterId: 'ch11', title: 'Electron Drift in a Conductor', tier: 'standard', status: 'planned', ncertRef: '§11.1', summary: 'Visualising electron drift as current flows.' },
  { id: 'P-31', chapterId: 'ch11', title: 'Resistors in Series', tier: 'standard', status: 'available', ncertRef: '§11.6.1', summary: 'Current stays constant, voltage divides.', template: 'circuit-board' },
  { id: 'P-32', chapterId: 'ch11', title: 'Resistors in Parallel', tier: 'standard', status: 'available', ncertRef: '§11.6.2', summary: 'Voltage stays constant, current divides.', template: 'circuit-board' },
  { id: 'P-33', chapterId: 'ch11', title: 'Mixed Series-Parallel Network', tier: 'standard', status: 'available', ncertRef: 'Fig 11.12', summary: 'A network combining series and parallel resistors, solved by reduction.', template: 'circuit-board' },
  { id: 'P-34', chapterId: 'ch11', title: 'Heating Effect of Current — H = I²Rt', tier: 'standard', status: 'available', ncertRef: '§11.7', summary: 'A filament glowing brighter as the square of the current, with a live power readout.', template: 'circuit-board' },
  { id: 'P-35', chapterId: 'ch11', title: 'Short Circuit and the Need for a Fuse', tier: 'standard', status: 'available', ncertRef: '§11.7.1', summary: 'Close a short across the lamp and watch the current spike while the lamp goes dark.', template: 'circuit-board' },
  { id: 'P-36', chapterId: 'ch11', title: 'Electric Power and the Energy Bill', tier: 'standard', status: 'available', ncertRef: '§11.7.1', summary: 'Calculating power and energy cost in kWh.', template: 'plot-bench' },
];

/** Ch 12 — Magnetic Effects of Electric Current. */
const CH12: CatalogEntry[] = [
  { id: 'P-37', chapterId: 'ch12', title: 'Oersted’s Experiment — a Compass near a Wire', tier: 'standard', status: 'available', ncertRef: 'Activity 12.1', summary: 'A compass deflects near a current-carrying wire, and stops deflecting when the current is switched off.', template: 'field-viewer' },
  { id: 'P-38', chapterId: 'ch12', title: 'Bar Magnet Field Lines', tier: 'standard', status: 'available', ncertRef: 'Fig 12.4', summary: 'Field lines around a bar magnet, probed with a movable compass.', template: 'field-viewer' },
  { id: 'P-39', chapterId: 'ch12', title: 'Field of a Straight Conductor — Right-Hand Thumb Rule', tier: 'standard', status: 'available', ncertRef: '§12.2.1', summary: 'Concentric circular field lines around a wire, and the right-hand thumb rule that gives their direction.', template: 'field-viewer' },
  { id: 'P-40', chapterId: 'ch12', title: 'Field of a Circular Loop', tier: 'standard', status: 'available', ncertRef: '§12.2.3', summary: 'Magnetic field pattern of a current loop, straight along the axis and circular near the wire.', template: 'field-viewer' },
  { id: 'P-41', chapterId: 'ch12', title: 'Solenoid Field and the Electromagnet', tier: 'showcase', status: 'available', ncertRef: '§12.2.4', summary: 'A solenoid behaves like a bar magnet; add turns and current to strengthen the field.', template: 'field-viewer' },
  { id: 'P-42', chapterId: 'ch12', title: 'Force on a Current-Carrying Conductor', tier: 'standard', status: 'available', ncertRef: 'Fig 12.13', summary: 'Fleming’s left-hand rule, and how the force changes with current and field.', template: 'em-machine' },
  { id: 'P-43', chapterId: 'ch12', title: 'DC Electric Motor', tier: 'showcase', status: 'available', ncertRef: '§12.4', summary: 'A split-ring commutator keeps the coil turning the same way every half turn.', template: 'em-machine' },
  { id: 'P-44', chapterId: 'ch12', title: 'Electromagnetic Induction', tier: 'showcase', status: 'available', ncertRef: '§12.5', summary: 'A magnet moved through a coil induces a current — but only while it moves.', template: 'em-machine' },
  { id: 'P-45', chapterId: 'ch12', title: 'AC and DC Generators', tier: 'standard', status: 'available', ncertRef: '§12.5.1', summary: 'The same coil gives alternating or direct current depending only on the rings.', template: 'em-machine' },
  { id: 'P-46', chapterId: 'ch12', title: 'Domestic Wiring', tier: 'standard', status: 'planned', ncertRef: 'Fig 12.15', summary: 'Live/neutral/earth, MCB, and an earthing fault.' },
];

export const PHYSICS_CATALOG: readonly CatalogEntry[] = [...CH9, ...CH10, ...CH11, ...CH12];
