import type { CatalogEntry } from '../types.js';

/** Ch 5 — Life Processes. */
const CH5: CatalogEntry[] = [
  { id: 'B-01', chapterId: 'ch5', title: 'Leaf Cross-section', tier: 'standard', status: 'available', ncertRef: 'Fig 5.1', summary: 'Layers of a leaf, zoomable to the chloroplast.', template: 'anatomy-viewer' },
  { id: 'B-02', chapterId: 'ch5', title: 'Stomata Open/Close', tier: 'standard', status: 'planned', ncertRef: '§5.2', summary: 'Guard-cell turgor controls gas exchange.' },
  { id: 'B-03', chapterId: 'ch5', title: 'Photosynthesis', tier: 'showcase', status: 'planned', ncertRef: '§5.2.1', summary: 'Light, CO₂, water and chlorophyll sliders drive O₂ and glucose production rate.', template: 'process-timeline' },
  { id: 'B-04', chapterId: 'ch5', title: 'Starch Test on a Variegated Leaf', tier: 'standard', status: 'planned', ncertRef: 'Activity 5.2', summary: 'Only the green parts of a variegated leaf test positive for starch.' },
  { id: 'B-05', chapterId: 'ch5', title: 'CO₂ is Necessary for Photosynthesis', tier: 'standard', status: 'planned', ncertRef: 'Activity 5.3', summary: 'A KOH control setup shows CO₂ is required.' },
  { id: 'B-06', chapterId: 'ch5', title: 'Nutrition in Amoeba', tier: 'standard', status: 'planned', ncertRef: 'Fig 5.5', summary: 'Pseudopodia engulf food into a food vacuole.' },
  { id: 'B-07', chapterId: 'ch5', title: 'Human Alimentary Canal', tier: 'showcase', status: 'available', ncertRef: '§5.2.4', summary: 'Peristalsis and region-by-region enzyme action.', template: 'anatomy-viewer' },
  { id: 'B-08', chapterId: 'ch5', title: 'Villi & Absorption', tier: 'standard', status: 'available', ncertRef: '§5.2.4', summary: 'Surface area and nutrient uptake.', template: 'anatomy-viewer' },
  { id: 'B-09', chapterId: 'ch5', title: 'Respiration Pathways', tier: 'showcase', status: 'planned', ncertRef: 'Fig 5.8', summary: 'Aerobic vs anaerobic (lactic acid / ethanol) respiration, and ATP yield.' },
  { id: 'B-10', chapterId: 'ch5', title: 'Human Respiratory System', tier: 'showcase', status: 'available', ncertRef: 'Fig 5.9', summary: 'Breathing and alveolar gas exchange.', template: 'anatomy-viewer' },
  { id: 'B-11', chapterId: 'ch5', title: 'Human Heart', tier: 'showcase', status: 'available', ncertRef: 'Fig 5.10', summary: 'Four chambers, valves, and double circulation.', template: 'anatomy-viewer' },
  { id: 'B-12', chapterId: 'ch5', title: 'Blood Vessel Comparison', tier: 'standard', status: 'available', ncertRef: '§5.4.1', summary: 'Artery vs vein vs capillary.', template: 'anatomy-viewer' },
  { id: 'B-13', chapterId: 'ch5', title: 'Oxygen/CO₂ Transport by Haemoglobin', tier: 'standard', status: 'planned', ncertRef: 'Fig 5.11', summary: 'Colour changes with oxygenation state.' },
  { id: 'B-14', chapterId: 'ch5', title: 'Transpiration Pull', tier: 'standard', status: 'planned', ncertRef: 'Fig 5.12', summary: 'Water column rising through the xylem.', template: 'process-timeline' },
  { id: 'B-15', chapterId: 'ch5', title: 'Translocation in Phloem', tier: 'standard', status: 'planned', ncertRef: '§5.4.2', summary: 'Source-to-sink pressure flow.' },
  { id: 'B-16', chapterId: 'ch5', title: 'Nephron — Urine Formation', tier: 'showcase', status: 'available', ncertRef: 'Fig 5.14', summary: 'Filtration and reabsorption in a nephron.', template: 'anatomy-viewer' },
  { id: 'B-17', chapterId: 'ch5', title: 'Dialysis Machine vs Kidney', tier: 'standard', status: 'planned', ncertRef: '§5.5.1', summary: 'How dialysis substitutes for kidney function.' },
];

/** Ch 6 — Control and Coordination. */
const CH6: CatalogEntry[] = [
  { id: 'B-18', chapterId: 'ch6', title: 'Neuron & Impulse Propagation', tier: 'standard', status: 'planned', ncertRef: '§6.1', summary: 'A nerve impulse travelling along an axon.' },
  { id: 'B-19', chapterId: 'ch6', title: 'Synapse', tier: 'standard', status: 'planned', ncertRef: '§6.1.4', summary: 'Neurotransmitter release across the synaptic cleft.' },
  { id: 'B-20', chapterId: 'ch6', title: 'Reflex Arc', tier: 'showcase', status: 'planned', ncertRef: '§6.1.1', summary: 'Receptor to spinal cord to effector, with timing.', template: 'process-timeline' },
  { id: 'B-21', chapterId: 'ch6', title: 'Human Brain', tier: 'standard', status: 'available', ncertRef: 'Fig 6.3', summary: 'Fore-, mid- and hind-brain regions and their functions.', template: 'anatomy-viewer' },
  { id: 'B-22', chapterId: 'ch6', title: 'Muscle Contraction', tier: 'standard', status: 'planned', ncertRef: '§6.1.4', summary: 'Protein shape change during contraction.' },
  { id: 'B-23', chapterId: 'ch6', title: 'Tropisms', tier: 'standard', status: 'planned', ncertRef: '§6.2', summary: 'Phototropism, geotropism, hydrotropism, chemotropism.' },
  { id: 'B-24', chapterId: 'ch6', title: 'Sensitive Plant (Mimosa) Touch Response', tier: 'standard', status: 'planned', ncertRef: 'Fig 6.4', summary: 'Rapid turgor loss on touch.' },
  { id: 'B-25', chapterId: 'ch6', title: 'Plant Hormones', tier: 'standard', status: 'planned', ncertRef: '§6.2.2', summary: 'Auxin, gibberellin, cytokinin and ABA.' },
  { id: 'B-26', chapterId: 'ch6', title: 'Endocrine Gland Map', tier: 'standard', status: 'available', ncertRef: 'Fig 6.7', summary: 'Endocrine glands and their hormone targets.', template: 'anatomy-viewer' },
  { id: 'B-27', chapterId: 'ch6', title: 'Feedback Control — Insulin & Blood Glucose', tier: 'showcase', status: 'planned', ncertRef: '§6.3', summary: 'Hormonal feedback loops.', template: 'process-timeline' },
];

/** Ch 7 — How do Organisms Reproduce? */
const CH7: CatalogEntry[] = [
  { id: 'B-28', chapterId: 'ch7', title: 'Binary Fission in Amoeba', tier: 'standard', status: 'planned', ncertRef: '§7.2.1', summary: 'Cell division into two.' },
  { id: 'B-29', chapterId: 'ch7', title: 'Multiple Fission in Plasmodium', tier: 'standard', status: 'planned', ncertRef: 'Fig 7.2', summary: 'One cell divides into many simultaneously.' },
  { id: 'B-30', chapterId: 'ch7', title: 'Fragmentation & Regeneration', tier: 'standard', status: 'planned', ncertRef: '§7.2.2-7.2.3', summary: 'Spirogyra fragmentation and Planaria regeneration.' },
  { id: 'B-31', chapterId: 'ch7', title: 'Budding in Hydra', tier: 'standard', status: 'planned', ncertRef: 'Fig 7.4', summary: 'A new individual buds off the parent.' },
  { id: 'B-32', chapterId: 'ch7', title: 'Vegetative Propagation', tier: 'standard', status: 'planned', ncertRef: '§7.2.5', summary: 'Bryophyllum, layering, grafting, tissue culture.' },
  { id: 'B-33', chapterId: 'ch7', title: 'Spore Formation in Rhizopus', tier: 'standard', status: 'planned', ncertRef: 'Fig 7.6', summary: 'Sporangium burst and spore dispersal.' },
  { id: 'B-34', chapterId: 'ch7', title: 'Flower Structure & Pollination', tier: 'showcase', status: 'available', ncertRef: 'Fig 7.7', summary: 'Flower parts, pollination, and pollen-tube growth to fertilisation.', template: 'anatomy-viewer' },
  { id: 'B-35', chapterId: 'ch7', title: 'Seed Germination', tier: 'standard', status: 'planned', ncertRef: 'Fig 7.9', summary: 'Seed structure and time-lapse germination.' },
  { id: 'B-36', chapterId: 'ch7', title: 'Human Male Reproductive System', tier: 'standard', status: 'planned', ncertRef: 'Fig 7.10', summary: 'Labelled anatomy.', template: 'anatomy-viewer' },
  { id: 'B-37', chapterId: 'ch7', title: 'Human Female Reproductive System', tier: 'standard', status: 'planned', ncertRef: '§7.3.3', summary: 'Labelled anatomy.', template: 'anatomy-viewer' },
  { id: 'B-38', chapterId: 'ch7', title: 'Menstrual Cycle', tier: 'showcase', status: 'planned', ncertRef: '§7.3.3', summary: 'Hormone curves synced to the uterine lining.', template: 'process-timeline' },
  { id: 'B-39', chapterId: 'ch7', title: 'Fertilisation & Implantation', tier: 'standard', status: 'planned', ncertRef: '§7.3.3', summary: 'Fertilisation, cleavage, implantation, placental exchange.', template: 'process-timeline' },
  { id: 'B-40', chapterId: 'ch7', title: 'Contraception Methods', tier: 'standard', status: 'planned', ncertRef: '§7.4', summary: 'How different contraception methods work.' },
];

/** Ch 8 — Heredity. */
const CH8: CatalogEntry[] = [
  { id: 'B-41', chapterId: 'ch8', title: 'Monohybrid Cross', tier: 'showcase', status: 'planned', ncertRef: 'Fig 9.5 (rationalised numbering)', summary: 'F1/F2 generations and the 3:1 ratio via an interactive Punnett square.' },
  { id: 'B-42', chapterId: 'ch8', title: 'Dihybrid Cross', tier: 'standard', status: 'planned', ncertRef: '§8.2.2', summary: 'Independent assortment and the 9:3:3:1 ratio.' },
  { id: 'B-43', chapterId: 'ch8', title: 'Dominant vs Recessive Traits', tier: 'standard', status: 'planned', ncertRef: '§8.2.1', summary: 'Earlobes, height, seed shape.' },
  { id: 'B-44', chapterId: 'ch8', title: 'Large-N Cross Sampler', tier: 'standard', status: 'planned', ncertRef: '§8.2.2', summary: 'Watch the observed ratio converge to the expected ratio.' },
  { id: 'B-45', chapterId: 'ch8', title: 'Sex Determination (XX/XY)', tier: 'standard', status: 'planned', ncertRef: '§8.2.4', summary: 'How sex is determined in humans.' },
];

/** Ch 13 — Our Environment. */
const CH13: CatalogEntry[] = [
  { id: 'B-46', chapterId: 'ch13', title: 'Food Chain Builder', tier: 'showcase', status: 'planned', ncertRef: '§13.1.1', summary: 'Build a food chain and see the trophic levels.' },
  { id: 'B-47', chapterId: 'ch13', title: '10% Energy Flow Pyramid', tier: 'standard', status: 'planned', ncertRef: 'Fig 13.4', summary: 'Energy loss moving up trophic levels.' },
  { id: 'B-48', chapterId: 'ch13', title: 'Food Web', tier: 'standard', status: 'planned', ncertRef: 'Fig 13.3', summary: 'Remove a species and watch the cascade.' },
  { id: 'B-49', chapterId: 'ch13', title: 'Biomagnification', tier: 'standard', status: 'planned', ncertRef: '§13.1.1', summary: 'Pesticide concentration increasing up trophic levels.' },
  { id: 'B-50', chapterId: 'ch13', title: 'Biodegradable vs Non-biodegradable', tier: 'standard', status: 'planned', ncertRef: '§13.2', summary: 'Decomposition timelines compared.' },
  { id: 'B-51', chapterId: 'ch13', title: 'Ozone Layer & CFC Depletion', tier: 'standard', status: 'planned', ncertRef: '§13.2.1', summary: 'Ozone formation and depletion by CFCs.' },
  { id: 'B-52', chapterId: 'ch13', title: 'Waste Management', tier: 'standard', status: 'planned', ncertRef: '§13.2.2', summary: 'Segregation and disposal routes.' },
];

export const BIOLOGY_CATALOG: readonly CatalogEntry[] = [...CH5, ...CH6, ...CH7, ...CH8, ...CH13];
