import type { CatalogEntry } from '../types.js';

/** Ch 1 — Chemical Reactions and Equations. */
const CH1: CatalogEntry[] = [
  { id: 'C-01', chapterId: 'ch1', title: 'Chemical Equation Balancer', tier: 'showcase', status: 'planned', ncertRef: '§1.1.1', summary: 'Type an equation and auto-balance it, with step-by-step hints.' },
  { id: 'C-02', chapterId: 'ch1', title: 'Burning a Magnesium Ribbon', tier: 'standard', status: 'available', ncertRef: 'Activity 1.1', summary: 'Magnesium burns in air to form magnesium oxide.', template: 'reaction-vessel-bench' },
  { id: 'C-03', chapterId: 'ch1', title: 'Combination Reaction — Slaking Quicklime', tier: 'standard', status: 'available', ncertRef: '§1.2.1', summary: 'Calcium oxide plus water, an exothermic combination reaction.', template: 'reaction-vessel-bench' },
  { id: 'C-04', chapterId: 'ch1', title: 'Decomposition — Heating Ferrous Sulphate', tier: 'standard', status: 'available', ncertRef: 'Activity 1.4', summary: 'Colour and odour change on heating ferrous sulphate crystals.', template: 'reaction-vessel-bench' },
  { id: 'C-05', chapterId: 'ch1', title: 'Decomposition — Heating Lead Nitrate', tier: 'standard', status: 'available', ncertRef: 'Fig 1.5', summary: 'Brown NO₂ gas evolves on heating lead nitrate.', template: 'reaction-vessel-bench' },
  { id: 'C-06', chapterId: 'ch1', title: 'Electrolysis of Water', tier: 'showcase', status: 'planned', ncertRef: 'Activity 1.7', summary: 'Hydrogen and oxygen evolve in a 2:1 volume ratio.' },
  { id: 'C-07', chapterId: 'ch1', title: 'Photolysis — Silver Chloride in Sunlight', tier: 'standard', status: 'available', ncertRef: 'Activity 1.9', summary: 'White AgCl turns grey in sunlight.', template: 'reaction-vessel-bench' },
  { id: 'C-08', chapterId: 'ch1', title: 'Displacement — Iron and Copper Sulphate', tier: 'showcase', status: 'available', ncertRef: 'Activity 1.10', summary: 'An iron nail displaces copper from copper sulphate solution — the solution fades from blue to pale green.', template: 'reaction-vessel-bench' },
  { id: 'C-09', chapterId: 'ch1', title: 'Double Displacement — Barium Sulphate Precipitate', tier: 'showcase', status: 'available', ncertRef: 'Activity 1.9', summary: 'Sodium sulfate and barium chloride react to form a white barium sulfate precipitate, limited by whichever reagent runs out first.', template: 'reaction-vessel-bench' },
  { id: 'C-10', chapterId: 'ch1', title: 'Oxidation — Copper to Copper Oxide', tier: 'standard', status: 'available', ncertRef: '§1.2.5', summary: 'Oxidation and reduction labelled on the same reaction.', template: 'reaction-vessel-bench' },
  { id: 'C-11', chapterId: 'ch1', title: 'Corrosion — Iron Rusting', tier: 'standard', status: 'available', ncertRef: '§1.3.1', summary: 'Rusting over time — oxygen and moisture.', template: 'reaction-vessel-bench' },
  { id: 'C-12', chapterId: 'ch1', title: 'Rancidity', tier: 'standard', status: 'planned', ncertRef: '§1.3.2', summary: 'Oxidation of fats, and how antioxidants slow it.' },
];

/** Ch 2 — Acids, Bases and Salts. */
const CH2: CatalogEntry[] = [
  { id: 'C-13', chapterId: 'ch2', title: 'Indicator Lab', tier: 'standard', status: 'planned', ncertRef: '§2.1', summary: 'Litmus, methyl orange and phenolphthalein on acids and bases.' },
  { id: 'C-14', chapterId: 'ch2', title: 'Acid + Metal → Hydrogen Gas', tier: 'standard', status: 'available', ncertRef: '§2.1.2', summary: 'Hydrogen gas evolves and pops with a lit splint.', template: 'reaction-vessel-bench' },
  { id: 'C-15', chapterId: 'ch2', title: 'Metal Carbonate + Acid → Carbon Dioxide', tier: 'standard', status: 'available', ncertRef: '§2.1.3', summary: 'Carbon dioxide turns limewater milky.', template: 'reaction-vessel-bench' },
  { id: 'C-16', chapterId: 'ch2', title: 'Neutralisation — Acid + Base', tier: 'showcase', status: 'available', ncertRef: '§2.1.4', summary: 'Hydrochloric acid and sodium hydroxide react to form salt and water, with a small temperature rise. (Simplified mix demo — a full titration curve is not modelled.)', template: 'reaction-vessel-bench' },
  { id: 'C-17', chapterId: 'ch2', title: 'Metal Oxide + Acid — a Base That Is Not an Alkali', tier: 'standard', status: 'available', ncertRef: '§2.1.5', summary: 'Metal oxide + acid; non-metal oxide + base.', template: 'reaction-vessel-bench' },
  { id: 'C-18', chapterId: 'ch2', title: 'Ionisation in Water', tier: 'standard', status: 'planned', ncertRef: '§2.2.1', summary: 'Why HCl needs water to show acidic behaviour.' },
  { id: 'C-19', chapterId: 'ch2', title: 'Dilution — Acid into Water', tier: 'standard', status: 'planned', ncertRef: '§2.3', summary: 'Why acid is added to water, not the reverse.' },
  { id: 'C-20', chapterId: 'ch2', title: 'Universal pH Scale Explorer', tier: 'showcase', status: 'planned', ncertRef: '§2.4', summary: 'Everyday substances placed on the pH scale.' },
  { id: 'C-21', chapterId: 'ch2', title: 'pH in Daily Life', tier: 'standard', status: 'planned', ncertRef: '§2.4.1', summary: 'Tooth decay, soil pH, antacids and bee stings.' },
  { id: 'C-22', chapterId: 'ch2', title: 'Chlor-alkali Process', tier: 'standard', status: 'planned', ncertRef: '§2.4.3', summary: 'Electrolysis of brine and its three products.' },
  { id: 'C-23', chapterId: 'ch2', title: 'Water of Crystallisation — Blue Vitriol', tier: 'standard', status: 'available', ncertRef: '§2.4.4', summary: 'Blue copper sulfate crystals turn white on heating, and back.', template: 'reaction-vessel-bench' },
  { id: 'C-24', chapterId: 'ch2', title: 'Plaster of Paris Setting into Gypsum', tier: 'standard', status: 'available', ncertRef: '§2.4.4', summary: 'Setting reaction of Plaster of Paris.', template: 'reaction-vessel-bench' },
  { id: 'C-25', chapterId: 'ch2', title: 'Salt Family Mapper', tier: 'standard', status: 'planned', ncertRef: '§2.4.1', summary: 'Matching salts to their parent acid and base.' },
];

/** Ch 3 — Metals and Non-metals. */
const CH3: CatalogEntry[] = [
  { id: 'C-26', chapterId: 'ch3', title: 'Physical Properties Bench', tier: 'standard', status: 'planned', ncertRef: '§3.1', summary: 'Malleability, ductility, sonority and lustre.' },
  { id: 'C-27', chapterId: 'ch3', title: 'Conductivity Tester', tier: 'standard', status: 'planned', ncertRef: 'Fig 3.2', summary: 'Electrical and thermal conductivity of metals.' },
  { id: 'C-28', chapterId: 'ch3', title: 'Metals Burnt in Air', tier: 'standard', status: 'planned', ncertRef: '§3.2.1', summary: 'Flame colour and the amphoteric nature of some oxides.' },
  { id: 'C-29', chapterId: 'ch3', title: 'Metal + Water — Sodium', tier: 'standard', status: 'available', ncertRef: '§3.2.2', summary: 'Reactivity comparison of metals with water and steam.', template: 'reaction-vessel-bench' },
  { id: 'C-30', chapterId: 'ch3', title: 'Metal + Acid — Reactivity Race', tier: 'standard', status: 'planned', ncertRef: '§3.2.3', summary: 'Rate of hydrogen evolution as a reactivity proxy.' },
  { id: 'C-31', chapterId: 'ch3', title: 'Displacement in Salt Solutions', tier: 'showcase', status: 'planned', ncertRef: '§3.2.4', summary: 'Derive the reactivity series from displacement reactions.' },
  { id: 'C-32', chapterId: 'ch3', title: 'Ionic Bond Formation — NaCl', tier: 'standard', status: 'planned', ncertRef: 'Fig 3.4', summary: 'Electron transfer from sodium to chlorine.' },
  { id: 'C-33', chapterId: 'ch3', title: 'Properties of Ionic Compounds', tier: 'standard', status: 'planned', ncertRef: '§3.3.1', summary: 'Melting point and conduction in the molten state vs solution.' },
  { id: 'C-34', chapterId: 'ch3', title: 'Extraction of Metals — the Pipeline', tier: 'showcase', status: 'planned', ncertRef: '§3.4.1', summary: 'Ore to concentration to roasting/calcination to reduction.' },
  { id: 'C-35', chapterId: 'ch3', title: 'The Thermit Reaction', tier: 'standard', status: 'available', ncertRef: '§3.5', summary: 'Joining railway tracks with the thermit reaction.', template: 'reaction-vessel-bench' },
  { id: 'C-36', chapterId: 'ch3', title: 'Electrolytic Refining of Copper', tier: 'standard', status: 'planned', ncertRef: '§3.4.6', summary: 'Purifying copper by electrolysis.' },
  { id: 'C-37', chapterId: 'ch3', title: 'Corrosion Prevention', tier: 'standard', status: 'planned', ncertRef: '§3.5.1', summary: 'Painting, oiling, galvanising and alloying compared.' },
  { id: 'C-38', chapterId: 'ch3', title: 'Alloy Composition Explorer', tier: 'standard', status: 'planned', ncertRef: '§3.5.2', summary: 'Brass, bronze, solder and amalgam.' },
];

/** Ch 4 — Carbon and its Compounds. */
const CH4: CatalogEntry[] = [
  { id: 'C-39', chapterId: 'ch4', title: 'Covalent Bonds — Sharing Electrons', tier: 'showcase', status: 'available', ncertRef: '§4.1', summary: 'Electron-dot structures for H₂, O₂, N₂, H₂O, NH₃ and CH₄, with the bonds drawn as the shared electrons themselves.', template: 'molecule-bench' },
  { id: 'C-40', chapterId: 'ch4', title: 'Tetravalency and Catenation', tier: 'standard', status: 'available', ncertRef: '§4.2', summary: 'Build carbon chains and rings of any length — every carbon comes out with four bonds because valency is the rule the picture is generated from.', template: 'molecule-bench' },
  { id: 'C-41', chapterId: 'ch4', title: 'Saturated and Unsaturated Compounds', tier: 'standard', status: 'available', ncertRef: '§4.2.1', summary: 'Single, double and triple carbon-carbon bonds, and the two hydrogens lost each time.', template: 'molecule-bench' },
  { id: 'C-42', chapterId: 'ch4', title: 'Isomers — Same Formula, Different Structure', tier: 'standard', status: 'available', ncertRef: '§4.2.2', summary: 'The isomers of butane and pentane: identical molecular formula, different skeletons.', template: 'molecule-bench' },
  { id: 'C-43', chapterId: 'ch4', title: 'Homologous Series Generator', tier: 'standard', status: 'planned', ncertRef: '§4.2.4', summary: 'Boiling/melting point trends down a homologous series.' },
  { id: 'C-44', chapterId: 'ch4', title: 'Functional Groups', tier: 'standard', status: 'available', ncertRef: '§4.2.5', summary: 'Hang an alcohol, halogen, amine or carbonyl group on a chain and watch the formula follow.', template: 'molecule-bench' },
  { id: 'C-45', chapterId: 'ch4', title: 'Combustion — Sooty vs Clean Flame', tier: 'standard', status: 'planned', ncertRef: '§4.3.1', summary: 'Oxygen supply and flame character.' },
  { id: 'C-46', chapterId: 'ch4', title: 'Oxidation — Ethanol to Ethanoic Acid', tier: 'standard', status: 'available', ncertRef: '§4.4.1', summary: 'Alkaline KMnO₄ oxidises ethanol to ethanoic acid.', template: 'reaction-vessel-bench' },
  { id: 'C-47', chapterId: 'ch4', title: 'Addition — Hydrogenating Vegetable Oil', tier: 'standard', status: 'available', ncertRef: '§4.3.3', summary: 'Vegetable oil to vegetable ghee with a nickel catalyst.', template: 'reaction-vessel-bench' },
  { id: 'C-48', chapterId: 'ch4', title: 'Substitution — Methane and Chlorine', tier: 'standard', status: 'available', ncertRef: '§4.3.4', summary: 'Substitution under sunlight.', template: 'reaction-vessel-bench' },
  { id: 'C-49', chapterId: 'ch4', title: 'Esterification — Making a Sweet-Smelling Ester', tier: 'standard', status: 'available', ncertRef: '§4.4.1', summary: 'Making an ester, then breaking it back down to soap.', template: 'reaction-vessel-bench' },
  { id: 'C-50', chapterId: 'ch4', title: 'Soap Micelle Formation', tier: 'showcase', status: 'planned', ncertRef: '§4.4.2', summary: 'How a soap micelle traps oil and grease, animated cross-section.' },
  { id: 'C-51', chapterId: 'ch4', title: 'Hard Water and Scum', tier: 'standard', status: 'available', ncertRef: '§4.4.2', summary: 'Soap vs detergent in hard water.', template: 'reaction-vessel-bench' },
];

export const CHEMISTRY_CATALOG: readonly CatalogEntry[] = [...CH1, ...CH2, ...CH3, ...CH4];
