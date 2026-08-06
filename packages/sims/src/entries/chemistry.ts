import type { SimRegistryEntry } from './types.js';

/**
 * Ch 1-3 — wet-lab reactions, all against the reaction/vessel bench template.
 * Adding another is a `ReactionRegistry` entry plus a config object.
 */
export const CHEMISTRY_ENTRIES: Record<string, SimRegistryEntry> = {
  'C-08': {
    id: 'C-08',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-08',
      title: 'Displacement — Iron and Copper Sulphate',
      reactionId: 'displacementCopperByIron',
      vesselKind: 'test-tube',
      // The slowest of the three: the blue-to-green sweep IS the lesson here,
      // so give the class time to watch it happen.
      reactionDurationS: 6,
      reagents: [
        { substanceId: 'iron', label: 'Iron filings', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'copperSulfate', label: 'Copper sulfate solution', min: 0.2, max: 2, default: 0.8, unit: 'mol' },
      ],
      actionLabel: 'Add iron',
    },
    explanation: {
      concept: 'Iron is more reactive than copper, so it displaces copper from copper sulfate solution — the blue solution fades as pale green iron(II) sulfate forms, and copper deposits on the iron.',
      keyPoints: [
        'Fe + CuSO₄ → FeSO₄ + Cu — a single displacement reaction.',
        'The blue-to-pale-green colour change is the visible evidence the reaction happened.',
        'This only works because iron is higher than copper in the reactivity series.',
        'Adjust the amounts and watch which reagent runs out first (the limiting reagent) control how much reaction occurs.',
      ],
      ncertRef: 'NCERT Ch 1, Activity 1.10',
    },
  },

  'C-09': {
    id: 'C-09',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-09',
      title: 'Double Displacement — Barium Sulphate Precipitate',
      reactionId: 'doubleDisplacementBariumSulfate',
      vesselKind: 'beaker',
      // Precipitate grains keep settling after the reaction finishes, so the
      // formation itself can be brisk without the demo feeling abrupt.
      reactionDurationS: 3.5,
      reagents: [
        { substanceId: 'sodiumSulfate', label: 'Sodium sulfate (Na₂SO₄)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'bariumChloride', label: 'Barium chloride (BaCl₂)', min: 0.2, max: 2, default: 0.6, unit: 'mol' },
      ],
    },
    explanation: {
      concept: 'When sodium sulfate and barium chloride solutions mix, their ions swap partners: the barium and sulfate ions combine into an insoluble white precipitate, while sodium and chloride stay dissolved.',
      keyPoints: [
        'Na₂SO₄ + BaCl₂ → BaSO₄↓ + 2 NaCl — a double displacement (precipitation) reaction.',
        'Barium sulfate is insoluble, so it separates out as a solid — you can watch the particles settle to the bottom.',
        'Sodium chloride stays dissolved, so the liquid never fully clears even after the solid settles.',
        'Change the reagent amounts and see how the amount of precipitate is capped by whichever reagent is smaller (the limiting reagent).',
        'Set both to the same amount and the readout says neither is limiting: the equation needs them 1 : 1, so they are used up together and nothing is left over. "Neither" is a real answer, not a missing one.',
      ],
      ncertRef: 'NCERT Ch 1, Activity 1.9',
    },
  },

  'C-15': {
    id: 'C-15',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-15',
      title: 'Metal Carbonate + Acid → Carbon Dioxide',
      reactionId: 'carbonateAcidCarbonDioxide',
      vesselKind: 'test-tube',
      // Brisk: the fizzing is the whole point and a slow trickle of bubbles
      // reads as a rendering fault rather than as a vigorous reaction.
      reactionDurationS: 4,
      reagents: [
        { substanceId: 'sodiumCarbonate', label: 'Sodium carbonate (Na₂CO₃)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'hydrochloricAcid', label: 'Hydrochloric acid (HCl)', min: 0.2, max: 2, default: 1.6, unit: 'mol' },
      ],
      actionLabel: 'Add the acid',
    },
    explanation: {
      concept: 'Any carbonate reacts with a dilute acid to give a salt, water and carbon dioxide gas — which is why the mixture fizzes vigorously.',
      keyPoints: [
        'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑ — note the two moles of acid needed per mole of carbonate.',
        'The bubbles are carbon dioxide. Passing them through limewater turns it milky, which is the standard test for CO₂.',
        'This fizzing is how you tell a carbonate from other salts, and it is the reaction behind baking soda in a cake and in a fire extinguisher.',
        'Reduce the acid and the bubbling stops early — the acid becomes the limiting reagent and some carbonate is left unreacted.',
        'Two moles of acid to one of carbonate is the balanced ratio, so 1.0 mol of carbonate to 2.0 mol of acid leaves neither in excess even though the two numbers are not equal. Ratios are compared against the coefficients, not against each other.',
      ],
      ncertRef: 'NCERT Ch 2, Activity 2.5',
    },
  },

  'C-16': {
    id: 'C-16',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-16',
      title: 'Neutralisation — Acid + Base',
      reactionId: 'neutralisationHclNaoh',
      vesselKind: 'beaker',
      // Nothing changes colour here — the temperature readout climbing is the
      // whole demonstration, so it needs to be slow enough to read as it moves.
      reactionDurationS: 5,
      reagents: [
        { substanceId: 'hydrochloricAcid', label: 'Hydrochloric acid (HCl)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'sodiumHydroxide', label: 'Sodium hydroxide (NaOH)', min: 0.2, max: 2, default: 1, unit: 'mol' },
      ],
      actionLabel: 'Add the acid',
    },
    explanation: {
      concept: 'An acid and a base neutralise each other, producing a salt and water and releasing a small amount of heat.',
      keyPoints: [
        'HCl + NaOH → NaCl + H₂O — a neutralisation reaction.',
        'Both products are colourless, so the reaction is invisible on its own. The pink you see is phenolphthalein, an indicator added to the alkali; it turns colourless the moment the base is used up.',
        'Specks of salt appear through the liquid and dissolve away instead of sinking. Sodium chloride is soluble, so no solid ever forms — compare the barium sulfate simulation, where the product is insoluble and settles into a layer on the bottom.',
        'The temperature readout rises slightly — neutralisation is exothermic.',
        'Equal moles of a strong acid and a strong base neutralise completely, leaving a neutral salt solution.',
        'Note that nothing fizzes here: an acid and an alkali produce only a salt and water. Bubbling means a carbonate or a metal is involved instead.',
        'This is a simplified mix demonstration — a full titration with a live pH curve (dropwise addition) is a further extension, not modelled here.',
      ],
      ncertRef: 'NCERT Ch 2, §2.1.4',
    },
  },

  'C-02': {
    id: 'C-02',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-02',
      title: 'Burning a Magnesium Ribbon',
      reactionId: 'magnesiumBurning',
      vesselKind: 'beaker',
      holder: 'tongs',
      reactionDurationS: 4,
      reagents: [
        { substanceId: 'magnesium', label: 'Magnesium ribbon', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'oxygen', label: 'Oxygen from the air', min: 0.2, max: 2, default: 1.2, unit: 'mol' },
      ],
      actionLabel: 'Light the ribbon',
    },
    explanation: {
      concept: 'Magnesium burns in air with a dazzling white flame, combining with oxygen to form a white powder — magnesium oxide. Two elements joining into one compound is a combination reaction.',
      keyPoints: [
        '2Mg + O₂ → 2MgO — a combination reaction, and also an oxidation of magnesium.',
        'Clean the ribbon with sandpaper first: magnesium is coated with a layer of oxide that would otherwise stop it catching.',
        'Never look straight at the flame. It is bright enough in the ultraviolet to damage your eyes.',
        'The grey metal ribbon becomes a white ash, which is the magnesium oxide.',
        'Magnesium oxide dissolved in water gives a basic solution — a metal oxide behaving as a base.',
      ],
      formula: '2Mg + O₂ → 2MgO',
      ncertRef: 'NCERT Ch 1, §1.1, Activity 1.1',
    },
  },

  'C-03': {
    id: 'C-03',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-03',
      title: 'Combination Reaction — Slaking Quicklime',
      reactionId: 'quicklimeSlaking',
      vesselKind: 'beaker',
      // A dish of dry white powder until the water goes in — which is the
      // activity: you pour water onto quicklime and it gets hot.
      contents: 'solid',
      reactionDurationS: 5,
      reagents: [
        { substanceId: 'calciumOxide', label: 'Quicklime (CaO)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 2, default: 1.4, unit: 'mol' },
      ],
      actionLabel: 'Add the water',
    },
    explanation: {
      concept: 'Quicklime reacts vigorously with water to give slaked lime, releasing a large amount of heat. Watch the temperature readout: this is the standard example of an exothermic combination reaction.',
      keyPoints: [
        'CaO + H₂O → Ca(OH)₂ — two reactants, one product, so a combination reaction.',
        'It is strongly exothermic. The textbook instruction is to touch the beaker: it is hot enough to feel.',
        'A solution of slaked lime in water is limewater, which is what turns milky when carbon dioxide is bubbled through it.',
        'Slaked lime is whitewash: it reacts slowly with carbon dioxide in the air to give a shiny finish of calcium carbonate.',
      ],
      formula: 'CaO + H₂O → Ca(OH)₂ + heat',
      ncertRef: 'NCERT Ch 1, §1.2.1',
    },
  },

  'C-04': {
    id: 'C-04',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-04',
      title: 'Decomposition — Heating Ferrous Sulphate',
      reactionId: 'ferrousSulfateDecomposition',
      vesselKind: 'test-tube',
      contents: 'solid',
      reactionDurationS: 6,
      reagents: [{ substanceId: 'ferrousSulfateCrystals', label: 'Ferrous sulphate crystals', min: 0.2, max: 2, default: 1, unit: 'mol' }],
    },
    explanation: {
      concept: 'Green ferrous sulphate crystals, heated, break down into reddish-brown iron(III) oxide and two sulphurous gases. One reactant becoming several products is a decomposition reaction.',
      keyPoints: [
        '2FeSO₄·7H₂O → Fe₂O₃ + SO₂ + SO₃ + 14H₂O — one substance in, four out.',
        'The crystals first lose their water of crystallisation and go from green to white, then decompose to the brown oxide.',
        'The gases smell strongly of burning sulphur, which is how you identify them without any apparatus.',
        'Decomposition needs energy put in — here as heat. Nothing at all happens until the burner is lit, which is what makes this the opposite of the exothermic combination next door.',
        'Reactions driven by heat like this are called thermal decompositions.',
      ],
      formula: '2FeSO₄·7H₂O —heat→ Fe₂O₃ + SO₂ + SO₃ + 14H₂O',
      ncertRef: 'NCERT Ch 1, §1.2.2',
    },
  },

  'C-05': {
    id: 'C-05',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-05',
      title: 'Decomposition — Heating Lead Nitrate',
      reactionId: 'leadNitrateDecomposition',
      vesselKind: 'test-tube',
      contents: 'solid',
      reactionDurationS: 5,
      reagents: [{ substanceId: 'leadNitrate', label: 'Lead nitrate crystals', min: 0.2, max: 2, default: 1, unit: 'mol' }],
    },
    explanation: {
      concept: 'Heating white lead nitrate crystals gives off thick brown fumes of nitrogen dioxide and leaves a yellow residue of lead oxide. The brown gas is the unmistakable sign of this decomposition.',
      keyPoints: [
        '2Pb(NO₃)₂ → 2PbO + 4NO₂ + O₂ — a thermal decomposition producing two gases.',
        'The brown gas is nitrogen dioxide. It is poisonous, so this is done in a fume cupboard.',
        'The white crystals leave a yellow solid behind: lead(II) oxide.',
        'Watch the mouth of the tube. In a dry solid the gas is not bubbling through anything, it simply escapes.',
        'Compare with the ferrous sulphate simulation: both are decompositions driven by heat, but they are identified by completely different observations.',
      ],
      formula: '2Pb(NO₃)₂ —heat→ 2PbO + 4NO₂ + O₂',
      ncertRef: 'NCERT Ch 1, §1.2.2',
    },
  },

  'C-07': {
    id: 'C-07',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-07',
      title: 'Photolysis — Silver Chloride in Sunlight',
      reactionId: 'silverChloridePhotolysis',
      vesselKind: 'beaker',
      contents: 'solid',
      reactionDurationS: 6,
      reagents: [{ substanceId: 'silverChloride', label: 'Silver chloride', min: 0.2, max: 2, default: 1, unit: 'mol' }],
    },
    explanation: {
      concept: 'White silver chloride turns grey when it is left in sunlight, because the light decomposes it into silver metal and chlorine gas. The energy driving the reaction is light rather than heat.',
      keyPoints: [
        '2AgCl —sunlight→ 2Ag + Cl₂ — a decomposition driven by light, called photolysis.',
        'The grey colour is finely divided silver metal.',
        'Keep it in the dark and nothing happens, which is why silver salts are stored in dark bottles.',
        'This is the reaction black-and-white photography was built on: light falling on a film decomposed silver salts wherever it struck.',
        'Silver bromide behaves the same way and was the one actually used in film.',
      ],
      formula: '2AgCl —sunlight→ 2Ag + Cl₂',
      ncertRef: 'NCERT Ch 1, §1.2.2',
    },
  },

  'C-10': {
    id: 'C-10',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-10',
      title: 'Oxidation — Copper to Copper Oxide',
      reactionId: 'copperOxidation',
      vesselKind: 'beaker',
      contents: 'solid',
      reactionDurationS: 5,
      reagents: [
        { substanceId: 'copper', label: 'Copper powder', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'oxygen', label: 'Oxygen from the air', min: 0.2, max: 2, default: 1.2, unit: 'mol' },
      ],
    },
    explanation: {
      concept: 'Heated in air, brown copper powder gains oxygen and turns into black copper oxide. Gaining oxygen is oxidation — and the same reaction run backwards, with hydrogen, is a reduction.',
      keyPoints: [
        '2Cu + O₂ → 2CuO — the copper is oxidised; brown becomes black.',
        'Pass hydrogen over the hot black oxide and it turns brown again: CuO + H₂ → Cu + H₂O.',
        'In that second reaction the copper oxide loses oxygen, so it is reduced, while the hydrogen gains it and is oxidised.',
        'Oxidation and reduction always happen together — one substance cannot lose oxygen unless another gains it. A reaction like this is called a redox reaction.',
        'The substance that gives up its oxygen is the oxidising agent; the one that takes it is the reducing agent.',
      ],
      formula: '2Cu + O₂ → 2CuO      CuO + H₂ → Cu + H₂O',
      ncertRef: 'NCERT Ch 1, §1.2.5',
    },
  },

  'C-11': {
    id: 'C-11',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-11',
      title: 'Corrosion — Iron Rusting',
      reactionId: 'ironRusting',
      vesselKind: 'beaker',
      contents: 'solid',
      // Rusting takes days. Running it slowly is the closest a simulation can
      // get to saying so, and it keeps the contrast with the brisk reactions.
      reactionDurationS: 10,
      reagents: [
        { substanceId: 'iron', label: 'Iron nails', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'oxygen', label: 'Oxygen (in damp air)', min: 0, max: 2, default: 1, unit: 'mol' },
      ],
      actionLabel: 'Leave it in damp air',
    },
    explanation: {
      concept: 'Iron left in damp air slowly gains oxygen and turns to reddish-brown rust. Corrosion is oxidation happening on its own, over days rather than seconds.',
      keyPoints: [
        '4Fe + 3O₂ → 2Fe₂O₃ — a slow oxidation of the metal at its surface.',
        'Both air and moisture are needed. Set the oxygen slider to zero and nothing rusts, which is the point of Activity 1.11 keeping one nail in boiled water under oil.',
        'Rust flakes off instead of forming a protective layer, so the metal underneath keeps corroding — which is why rusting eats right through iron.',
        'Aluminium corrodes too, but its oxide sticks, sealing the surface. That is why an aluminium window frame lasts and an iron one does not.',
        'Painting, oiling, greasing and galvanising all work the same way: keep the air and water off the metal.',
      ],
      formula: '4Fe + 3O₂ → 2Fe₂O₃',
      ncertRef: 'NCERT Ch 1, §1.3.1',
    },
  },

  'C-14': {
    id: 'C-14',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-14',
      title: 'Acid + Metal → Hydrogen Gas',
      reactionId: 'zincAcidHydrogen',
      vesselKind: 'test-tube',
      reactionDurationS: 4,
      reagents: [
        { substanceId: 'zinc', label: 'Zinc granules', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'sulfuricAcid', label: 'Dilute sulphuric acid', min: 0.2, max: 2, default: 1.4, unit: 'mol' },
      ],
      actionLabel: 'Add the acid',
    },
    explanation: {
      concept: 'A dilute acid reacts with a metal to give a salt and hydrogen gas. The bubbles are hydrogen, and a lit splint held at the mouth of the tube burns them with a squeaky pop.',
      keyPoints: [
        'Zn + H₂SO₄ → ZnSO₄ + H₂↑ — acid + metal → salt + hydrogen.',
        'The pop test is the standard identification for hydrogen.',
        'Not every metal does this. Copper, silver and gold are below hydrogen in the reactivity series and do not displace it from an acid.',
        'The reaction is exothermic, so the tube warms up a little.',
        'Compare with a carbonate and an acid, which also fizzes — but that gas is carbon dioxide, which puts a splint out instead of popping.',
      ],
      formula: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑',
      ncertRef: 'NCERT Ch 2, §2.1.2, Activity 2.3',
    },
  },

  'C-17': {
    id: 'C-17',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-17',
      title: 'Metal Oxide + Acid — a Base That Is Not an Alkali',
      reactionId: 'metalOxideWithAcid',
      vesselKind: 'beaker',
      reactionDurationS: 5,
      reagents: [
        { substanceId: 'copperOxide', label: 'Copper(II) oxide (black)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'hydrochloricAcid', label: 'Hydrochloric acid', min: 0.2, max: 2, default: 2, unit: 'mol' },
      ],
      actionLabel: 'Add the acid',
    },
    explanation: {
      concept: 'Black copper oxide dissolves in warm hydrochloric acid, giving a blue-green solution of copper chloride. A metal oxide reacting with an acid to give a salt and water is behaving exactly as a base does.',
      keyPoints: [
        'CuO + 2HCl → CuCl₂ + H₂O — metal oxide + acid → salt + water, the same pattern as base + acid.',
        'Metal oxides are therefore basic oxides, even though most of them do not dissolve in water to give an alkali.',
        'The black powder disappearing and the liquid turning blue-green is the visible evidence.',
        'Non-metal oxides do the opposite: carbon dioxide reacting with slaked lime gives a salt and water, so non-metal oxides are acidic.',
        'A few oxides — aluminium and zinc oxide — react with both acids and bases, and are called amphoteric.',
      ],
      formula: 'CuO + 2HCl → CuCl₂ + H₂O',
      ncertRef: 'NCERT Ch 2, §2.1.5, Activity 2.7',
    },
  },

  'C-23': {
    id: 'C-23',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-23',
      title: 'Water of Crystallisation — Blue Vitriol',
      reactionId: 'copperSulfateDehydration',
      vesselKind: 'test-tube',
      contents: 'solid',
      reactionDurationS: 5,
      reagents: [{ substanceId: 'copperSulfateHydrate', label: 'Copper sulphate crystals (CuSO₄·5H₂O)', min: 0.2, max: 2, default: 1, unit: 'mol' }],
    },
    explanation: {
      concept: 'Blue copper sulphate crystals contain five water molecules built into the crystal itself. Heat them and that water is driven off, leaving a white powder — add water back and the blue returns.',
      keyPoints: [
        'CuSO₄·5H₂O —heat→ CuSO₄ + 5H₂O. The five waters are the water of crystallisation.',
        'The blue colour belongs to the hydrated form. Anhydrous copper sulphate is white.',
        'Add a few drops of water to the white powder and it turns blue again, so the change can be reversed.',
        'That reversal is a test for water: anything containing water will turn white anhydrous copper sulphate blue.',
        'Other hydrated salts behave the same way — gypsum is CaSO₄·2H₂O, and washing soda is Na₂CO₃·10H₂O.',
      ],
      formula: 'CuSO₄·5H₂O ⇌ CuSO₄ + 5H₂O',
      ncertRef: 'NCERT Ch 2, §2.4.4, Activity 2.10',
    },
  },

  'C-24': {
    id: 'C-24',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-24',
      title: 'Plaster of Paris Setting into Gypsum',
      reactionId: 'plasterOfParisSetting',
      vesselKind: 'beaker',
      // A dry white powder until the water goes in, exactly as it comes out of
      // the bag. Mixing it with water is the whole activity.
      contents: 'solid',
      reactionDurationS: 6,
      reagents: [
        { substanceId: 'plasterOfParis', label: 'Plaster of Paris', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 4, default: 3, unit: 'mol' },
      ],
      actionLabel: 'Add the water',
    },
    explanation: {
      concept: 'Plaster of Paris takes up water and sets into a hard solid — gypsum. It is the same reaction that makes a plaster cast harden around a broken bone.',
      keyPoints: [
        'CaSO₄·½H₂O + 1½H₂O → CaSO₄·2H₂O — plaster of Paris taking on water to become gypsum.',
        'Plaster of Paris is made in the first place by heating gypsum to about 100 °C, driving most of the water back off.',
        'Setting is exothermic, which is why a plaster cast feels warm as it hardens.',
        'Nothing settles out and no water is left on top: it is all taken up into the crystals, and the paste goes hard right through into one solid mass.',
        'The interlocking crystals need slightly more room than the paste did, so it expands a little as it sets — which is why plaster fills a mould sharply instead of shrinking away from it.',
        'It must be stored in a moisture-proof container or it sets in the bag.',
        'The half water in the formula is real: two formula units of plaster of Paris share one molecule of water between them.',
      ],
      formula: 'CaSO₄·½H₂O + 1½H₂O → CaSO₄·2H₂O',
      ncertRef: 'NCERT Ch 2, §2.4.4',
    },
  },

  'C-29': {
    id: 'C-29',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-29',
      title: 'Metal + Water — Sodium',
      reactionId: 'sodiumWithWater',
      vesselKind: 'beaker',
      reactionDurationS: 3,
      reagents: [
        { substanceId: 'sodium', label: 'Sodium', min: 0.2, max: 2, default: 0.6, unit: 'mol' },
        { substanceId: 'water', label: 'Water', min: 0.2, max: 3, default: 2, unit: 'mol' },
      ],
      actionLabel: 'Drop the sodium in',
    },
    explanation: {
      concept: 'Sodium reacts with cold water so violently that the hydrogen it releases catches fire. How fiercely a metal reacts with water is a direct measure of where it sits in the reactivity series.',
      keyPoints: [
        '2Na + 2H₂O → 2NaOH + H₂ — the metal displaces hydrogen from water.',
        'So much heat is released that the hydrogen ignites, which is why sodium and potassium are kept under kerosene.',
        'Magnesium does not react with cold water, only with hot; iron needs steam; copper, silver and gold do not react with water at all.',
        'That order — sodium, magnesium, iron, copper — is the reactivity series being read off directly.',
        'The solution left behind is sodium hydroxide, an alkali, so a metal oxide or hydroxide is what you get.',
      ],
      formula: '2Na + 2H₂O → 2NaOH + H₂↑',
      ncertRef: 'NCERT Ch 3, §3.2.2',
    },
  },

  'C-35': {
    id: 'C-35',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-35',
      title: 'The Thermit Reaction',
      reactionId: 'thermitReaction',
      vesselKind: 'beaker',
      contents: 'solid',
      reactionDurationS: 4,
      reagents: [
        { substanceId: 'ironOxide', label: 'Iron(III) oxide', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'aluminium', label: 'Aluminium powder', min: 0.2, max: 3, default: 2, unit: 'mol' },
      ],
    },
    explanation: {
      concept: 'Aluminium is more reactive than iron, so it takes the oxygen away from iron oxide. The reaction gives out so much heat that the iron it produces comes out molten — hot enough to weld railway track.',
      keyPoints: [
        'Fe₂O₃ + 2Al → Al₂O₃ + 2Fe — a displacement reaction, and a highly exothermic one.',
        'The aluminium is oxidised and the iron oxide is reduced, so this is also a redox reaction.',
        'It needs a magnesium fuse to start: exothermic does not mean easy to start. Watch the temperature readout once it does.',
        'The molten iron runs into the gap between two rails and solidifies, joining them.',
        'Aluminium only displaces iron because it is higher in the reactivity series. The reverse reaction does not happen at all.',
      ],
      formula: 'Fe₂O₃ + 2Al → Al₂O₃ + 2Fe + heat',
      ncertRef: 'NCERT Ch 3, §3.2.4',
    },
  },

  'C-46': {
    id: 'C-46',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-46',
      title: 'Oxidation — Ethanol to Ethanoic Acid',
      reactionId: 'ethanolOxidation',
      vesselKind: 'test-tube',
      reactionDurationS: 6,
      reagents: [
        { substanceId: 'ethanol', label: 'Ethanol', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'oxygen', label: 'Oxygen supplied by the KMnO₄', min: 0.2, max: 2, default: 1, unit: 'mol' },
      ],
    },
    explanation: {
      concept: 'Warm ethanol with alkaline potassium permanganate and it is oxidised to ethanoic acid. The purple of the permanganate drains away as it does the oxidising, which is how you know when the reaction is over.',
      keyPoints: [
        'CH₃CH₂OH + [O] → CH₃COOH + H₂O — an alcohol oxidised to a carboxylic acid.',
        'Alkaline KMnO₄ or acidified K₂Cr₂O₇ supplies the oxygen. Reagents like these are called oxidising agents.',
        'Add the permanganate drop by drop: the purple disappears while there is still ethanol to oxidise, and stays once there is not.',
        'Ethanoic acid is the acid in vinegar — a 5–8 % solution of it in water.',
        'This is the same change that turns wine sour when it is left open to the air.',
      ],
      formula: 'CH₃CH₂OH + [O] —alkaline KMnO₄→ CH₃COOH + H₂O',
      ncertRef: 'NCERT Ch 4, §4.4.1',
    },
  },

  'C-47': {
    id: 'C-47',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-47',
      title: 'Addition — Hydrogenating Vegetable Oil',
      reactionId: 'hydrogenationOfOil',
      vesselKind: 'beaker',
      reactionDurationS: 6,
      reagents: [
        { substanceId: 'oleicAcid', label: 'Vegetable oil (unsaturated)', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'hydrogen', label: 'Hydrogen', min: 0.2, max: 2, default: 1, unit: 'mol' },
      ],
    },
    explanation: {
      concept: 'Unsaturated oils have carbon-carbon double bonds. Hydrogen adds across those double bonds in the presence of a nickel catalyst, turning a liquid oil into a solid fat.',
      keyPoints: [
        'An addition reaction: the double bond opens and a hydrogen atom attaches to each carbon.',
        'Only unsaturated compounds can do this. A saturated compound has no double bond for anything to add across.',
        'The nickel is a catalyst — it makes the reaction go without being used up, so it appears above the arrow rather than in the equation.',
        'This is how vegetable oil is turned into vanaspati ghee.',
        'Animal fats are already saturated. Unsaturated oils are the healthier choice, which is the argument against hydrogenated fats.',
      ],
      formula: 'C₁₇H₃₃COOH + H₂ —Ni→ C₁₇H₃₅COOH',
      ncertRef: 'NCERT Ch 4, §4.3.3',
    },
  },

  'C-48': {
    id: 'C-48',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-48',
      title: 'Substitution — Methane and Chlorine',
      reactionId: 'methaneSubstitution',
      vesselKind: 'beaker',
      reactionDurationS: 6,
      reagents: [
        { substanceId: 'methane', label: 'Methane', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'chlorine', label: 'Chlorine', min: 0.2, max: 2, default: 1, unit: 'mol' },
      ],
    },
    explanation: {
      concept: 'Saturated hydrocarbons are fairly unreactive, but in sunlight chlorine will replace their hydrogen atoms one at a time. Nothing is added — one atom is swapped for another, which is a substitution reaction.',
      keyPoints: [
        'CH₄ + Cl₂ —sunlight→ CH₃Cl + HCl. One hydrogen has been replaced by one chlorine.',
        'It needs sunlight. In the dark the mixture sits there unchanged.',
        'The reaction does not stop at one substitution: given more chlorine it goes on to CH₂Cl₂, CHCl₃ and CCl₄.',
        'Compare with addition, where a double bond opens and nothing leaves. In substitution something is always displaced — here, hydrogen chloride.',
        'Substitution is characteristic of saturated compounds; addition is characteristic of unsaturated ones.',
      ],
      formula: 'CH₄ + Cl₂ —sunlight→ CH₃Cl + HCl',
      ncertRef: 'NCERT Ch 4, §4.3.4',
    },
  },

  'C-49': {
    id: 'C-49',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-49',
      title: 'Esterification — Making a Sweet-Smelling Ester',
      reactionId: 'esterification',
      vesselKind: 'test-tube',
      reactionDurationS: 6,
      reagents: [
        { substanceId: 'ethanoicAcid', label: 'Ethanoic acid', min: 0.2, max: 2, default: 1, unit: 'mol' },
        { substanceId: 'ethanol', label: 'Ethanol', min: 0.2, max: 2, default: 1, unit: 'mol' },
      ],
    },
    explanation: {
      concept: 'A carboxylic acid and an alcohol, warmed with a little concentrated sulphuric acid, give an ester — recognised at once by its sweet, fruity smell.',
      keyPoints: [
        'CH₃COOH + C₂H₅OH → CH₃COOC₂H₅ + H₂O — an acid plus an alcohol gives an ester plus water.',
        'The sulphuric acid is a catalyst and a dehydrating agent; it does not appear in the equation.',
        'Esters are what give fruits their smells, and they are used in perfumes and flavourings.',
        'Warm the ester with sodium hydroxide and it breaks back down into the alcohol and the sodium salt of the acid. That reverse reaction is saponification.',
        'Saponification with a long-chain acid is exactly how soap is made — the sodium salt of a fatty acid.',
      ],
      formula: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
      ncertRef: 'NCERT Ch 4, §4.4.1',
    },
  },

  'C-51': {
    id: 'C-51',
    template: 'reaction-vessel-bench',
    config: {
      id: 'C-51',
      title: 'Hard Water and Scum',
      reactionId: 'soapScumInHardWater',
      vesselKind: 'beaker',
      reactionDurationS: 4,
      reagents: [
        { substanceId: 'sodiumStearate', label: 'Soap', min: 0.2, max: 3, default: 2, unit: 'mol' },
        { substanceId: 'calciumChloride', label: 'Calcium salts (the hardness)', min: 0, max: 2, default: 1, unit: 'mol' },
      ],
      actionLabel: 'Stir the soap in',
    },
    explanation: {
      concept: 'Hard water contains dissolved calcium and magnesium salts. Soap reacts with them to form an insoluble curdy solid — scum — instead of a lather, so the soap is wasted before it can clean anything.',
      keyPoints: [
        '2C₁₇H₃₅COONa + CaCl₂ → (C₁₇H₃₅COO)₂Ca↓ + 2NaCl. The calcium salt of the fatty acid is insoluble.',
        'Set the hardness to zero and no scum forms — the soap stays dissolved and can lather.',
        'The scum is what leaves a grey ring around a bath and stiffens washed clothes.',
        'Detergents are the ammonium or sulphonate salts of long-chain acids, and their calcium salts *are* soluble — so detergents lather even in hard water.',
        'This is the practical reason detergents largely replaced soap for laundry.',
      ],
      formula: '2C₁₇H₃₅COONa + CaCl₂ → (C₁₇H₃₅COO)₂Ca↓ + 2NaCl',
      ncertRef: 'NCERT Ch 4, §4.4.2',
    },
  },
};
