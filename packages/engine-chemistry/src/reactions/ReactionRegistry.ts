import type { Reaction } from './types.js';

/**
 * The reaction data set. A chemistry teacher who has never seen TypeScript
 * can review (and eventually, via the Phase 3 authoring tool — PLAN.md
 * §11.2 — author) entries here directly. Every entry is validated at build
 * time by ReactionRegistry.test.ts: coefficients must balance, and every
 * referenced substance must exist in the Substance registry.
 */
export const REACTIONS: Record<string, Reaction> = {
  doubleDisplacementBariumSulfate: {
    id: 'doubleDisplacementBariumSulfate',
    name: 'Sodium sulfate + Barium chloride → Barium sulfate + Sodium chloride',
    ncertRef: 'Ch 1, Activity 1.9',
    reactants: [
      { substanceId: 'sodiumSulfate', coefficient: 1 },
      { substanceId: 'bariumChloride', coefficient: 1 },
    ],
    products: [
      { substanceId: 'bariumSulfate', coefficient: 1 },
      { substanceId: 'sodiumChloride', coefficient: 2 },
    ],
    effects: [
      { type: 'precipitate', substanceId: 'bariumSulfate' },
      // Precipitating barium sulfate gives out about 26 kJ/mol, so in the
      // dilute solutions this activity uses the mixture warms by a degree or
      // so — real, and only just measurable. Declared rather than omitted so
      // the readout does not claim the mixture stayed at room temperature.
      { type: 'tempDelta', celsius: 1 },
    ],
  },

  displacementCopperByIron: {
    id: 'displacementCopperByIron',
    name: 'Iron + Copper(II) sulfate → Iron(II) sulfate + Copper',
    ncertRef: 'Ch 1, Activity 1.10',
    reactants: [
      { substanceId: 'iron', coefficient: 1 },
      { substanceId: 'copperSulfate', coefficient: 1 },
    ],
    products: [
      { substanceId: 'ironSulfate', coefficient: 1 },
      { substanceId: 'copper', coefficient: 1 },
    ],
    effects: [
      { type: 'colourChange', fromHex: '#2f6fd6', toHex: '#c7d9a8' },
      // Iron displacing copper releases about 149 kJ/mol; the tube is
      // noticeably warm by the time the blue has gone.
      { type: 'tempDelta', celsius: 6 },
    ],
  },

  neutralisationHclNaoh: {
    id: 'neutralisationHclNaoh',
    name: 'Hydrochloric acid + Sodium hydroxide → Sodium chloride + Water',
    ncertRef: 'Ch 2, Activity 2.4',
    reactants: [
      { substanceId: 'hydrochloricAcid', coefficient: 1 },
      { substanceId: 'sodiumHydroxide', coefficient: 1 },
    ],
    products: [
      { substanceId: 'sodiumChloride', coefficient: 1 },
      { substanceId: 'water', coefficient: 1 },
    ],
    effects: [
      // The enthalpy of neutralisation of a strong acid by a strong alkali is
      // −57.1 kJ/mol. At the scale of the activity — say 50 mL of 1 M acid to
      // 50 mL of 1 M alkali, so 0.05 mol in about 100 g of solution — that is
      // 2.9 kJ into 100 g of water, and the thermometer goes up by close to
      // seven degrees. It is the standard school measurement of ΔH_neut, and it
      // is why the instruction is to touch the beaker.
      { type: 'tempDelta', celsius: 7 },
      // Phenolphthalein: pink in the alkali, colourless once the acid has
      // neutralised it. Both the salt and the water produced here are
      // colourless, so without an indicator this reaction has nothing to see.
      { type: 'indicator', name: 'Phenolphthalein', beforeHex: '#e8558f', afterHex: '#f2f6fb' },
      // Salt appearing and dissolving, NOT settling: NaCl is soluble, so it
      // goes straight into solution. Shown so that "a salt is produced" is
      // visible rather than only asserted by the readouts.
      { type: 'dissolvingProduct', substanceId: 'sodiumChloride' },
    ],
  },

  carbonateAcidCarbonDioxide: {
    id: 'carbonateAcidCarbonDioxide',
    name: 'Sodium carbonate + Hydrochloric acid → Sodium chloride + Water + Carbon dioxide',
    ncertRef: 'Ch 2, Activity 2.5',
    reactants: [
      { substanceId: 'sodiumCarbonate', coefficient: 1 },
      { substanceId: 'hydrochloricAcid', coefficient: 2 },
    ],
    products: [
      { substanceId: 'sodiumChloride', coefficient: 2 },
      { substanceId: 'water', coefficient: 1 },
      { substanceId: 'carbonDioxide', coefficient: 1 },
    ],
    effects: [
      { type: 'gasEvolved', substanceId: 'carbonDioxide' },
      // Exothermic, at about 26 kJ/mol — a few degrees, not the cooling a
      // *hydrogen*carbonate would give. (Sodium bicarbonate and acid is the
      // well-known endothermic one; the carbonate is not.)
      { type: 'tempDelta', celsius: 3 },
    ],
  },

  // ------------------------------------------------------------------
  // Ch 1 §1.2 — the four reaction types, and Ch 1 §1.3 — corrosion
  // ------------------------------------------------------------------

  magnesiumBurning: {
    id: 'magnesiumBurning',
    name: 'Magnesium + Oxygen → Magnesium oxide',
    ncertRef: 'Ch 1, §1.1 Activity 1.1',
    requires: 'heat',
    conditions: ['burn in air'],
    reactants: [
      { substanceId: 'magnesium', coefficient: 2 },
      { substanceId: 'oxygen', coefficient: 1 },
    ],
    products: [{ substanceId: 'magnesiumOxide', coefficient: 2 }],
    effects: [
      { type: 'flame', colourHex: '#ffffff' },
      // No `runsAtC`: a ribbon held in tongs in the open air is not a mixture
      // whose temperature anyone takes, and the bench reports it as not
      // measured rather than inventing a figure for it. The declaration here
      // is that the reaction is strongly exothermic, which the flame shows.
      { type: 'tempDelta', celsius: 40 },
      { type: 'colourChange', fromHex: '#b8bcc4', toHex: '#f4f4f0' },
      // The dense white fumes of Activity 1.1. Magnesium oxide is a solid, but
      // it leaves the burning ribbon as a cloud of smoke rather than staying
      // where it formed, so it is emitted rather than settled.
      { type: 'gasEvolved', substanceId: 'magnesiumOxide' },
    ],
  },

  quicklimeSlaking: {
    id: 'quicklimeSlaking',
    name: 'Calcium oxide + Water → Calcium hydroxide',
    ncertRef: 'Ch 1, §1.2.1',
    reactants: [
      { substanceId: 'calciumOxide', coefficient: 1 },
      { substanceId: 'water', coefficient: 1 },
    ],
    products: [{ substanceId: 'calciumHydroxide', coefficient: 1 }],
    // The textbook instruction is to touch the beaker: it gets hot enough to
    // feel, which is what makes this the standard exothermic example.
    effects: [{ type: 'tempDelta', celsius: 28 }],
  },

  ferrousSulfateDecomposition: {
    id: 'ferrousSulfateDecomposition',
    name: 'Ferrous sulphate crystals → Iron(III) oxide + Sulphur dioxide + Sulphur trioxide + Water',
    ncertRef: 'Ch 1, §1.2.2',
    requires: 'heat',
    conditions: ['heat'],
    // The water of crystallisation goes at around 300 °C and the anhydrous
    // sulphate itself only breaks up at red heat, which is why NCERT says to
    // heat it strongly. Endothermic: the burner is paying for it.
    runsAtC: 680,
    reactants: [{ substanceId: 'ferrousSulfateCrystals', coefficient: 2 }],
    products: [
      { substanceId: 'ironOxide', coefficient: 1 },
      { substanceId: 'sulfurDioxide', coefficient: 1 },
      { substanceId: 'sulfurTrioxide', coefficient: 1 },
      { substanceId: 'water', coefficient: 14 },
    ],
    effects: [
      { type: 'colourChange', fromHex: '#7ab389', toHex: '#8b4a2f' },
      { type: 'gasEvolved', substanceId: 'sulfurDioxide' },
      { type: 'odour', note: 'the choking smell of burning sulphur' },
    ],
  },

  leadNitrateDecomposition: {
    id: 'leadNitrateDecomposition',
    name: 'Lead nitrate → Lead(II) oxide + Nitrogen dioxide + Oxygen',
    ncertRef: 'Ch 1, §1.2.2',
    requires: 'heat',
    conditions: ['heat'],
    // Lead nitrate crackles apart at about 470 °C. Endothermic, like every
    // thermal decomposition — the heat that breaks the bonds is the burner's.
    runsAtC: 470,
    reactants: [{ substanceId: 'leadNitrate', coefficient: 2 }],
    products: [
      { substanceId: 'leadOxide', coefficient: 2 },
      { substanceId: 'nitrogenDioxide', coefficient: 4 },
      { substanceId: 'oxygen', coefficient: 1 },
    ],
    effects: [
      { type: 'gasEvolved', substanceId: 'nitrogenDioxide' },
      { type: 'colourChange', fromHex: '#f5f5f2', toHex: '#dcb945' },
    ],
  },

  silverChloridePhotolysis: {
    id: 'silverChloridePhotolysis',
    name: 'Silver chloride → Silver + Chlorine',
    ncertRef: 'Ch 1, §1.2.2',
    requires: 'light',
    conditions: ['sunlight'],
    // Endothermic (+127 kJ/mol), but the energy arrives as light rather than
    // as heat, so the dish does not measurably warm or cool: no `tempDelta`,
    // and `runsAtC` would be wrong — there is no burner holding it anywhere.
    reactants: [{ substanceId: 'silverChloride', coefficient: 2 }],
    products: [
      { substanceId: 'silver', coefficient: 2 },
      { substanceId: 'chlorine', coefficient: 1 },
    ],
    // White to grey: the reaction that black-and-white photography ran on.
    effects: [{ type: 'colourChange', fromHex: '#f4f4f6', toHex: '#6f7378' }],
  },

  copperOxidation: {
    id: 'copperOxidation',
    name: 'Copper + Oxygen → Copper(II) oxide',
    ncertRef: 'Ch 1, §1.2.5',
    requires: 'heat',
    conditions: ['heat in air'],
    // Copper has to be red hot before the surface blackens. Exothermic in
    // itself (−157 kJ/mol of CuO), but the burner sets the temperature, so the
    // level is what the readout should show and not a rise from the room.
    runsAtC: 600,
    reactants: [
      { substanceId: 'copper', coefficient: 2 },
      { substanceId: 'oxygen', coefficient: 1 },
    ],
    products: [{ substanceId: 'copperOxide', coefficient: 2 }],
    effects: [{ type: 'colourChange', fromHex: '#c7783f', toHex: '#33302f' }],
  },

  copperOxideReduction: {
    id: 'copperOxideReduction',
    name: 'Copper(II) oxide + Hydrogen → Copper + Water',
    ncertRef: 'Ch 1, §1.2.5',
    requires: 'heat',
    conditions: ['pass hydrogen over it, and heat'],
    // Hydrogen reduces copper oxide from around 300 °C.
    runsAtC: 300,
    reactants: [
      { substanceId: 'copperOxide', coefficient: 1 },
      { substanceId: 'hydrogen', coefficient: 1 },
    ],
    products: [
      { substanceId: 'copper', coefficient: 1 },
      { substanceId: 'water', coefficient: 1 },
    ],
    // Black back to brown: the same reaction as `copperOxidation`, run the
    // other way, which is the point of putting the pair side by side.
    effects: [{ type: 'colourChange', fromHex: '#33302f', toHex: '#c7783f' }],
  },

  ironRusting: {
    id: 'ironRusting',
    name: 'Iron + Oxygen → Iron(III) oxide (rust)',
    ncertRef: 'Ch 1, §1.3.1',
    conditions: ['moist air, over days'],
    // Strongly exothermic on paper (−824 kJ/mol of Fe₂O₃) and completely
    // imperceptible in practice: spread over days, the heat leaks away as fast
    // as it appears. No `tempDelta`, because a nail that gets warm as it rusts
    // would be the wrong thing to teach. (Rusting *does* warm things when it is
    // made fast enough — that is how a chemical hand warmer works.)
    reactants: [
      { substanceId: 'iron', coefficient: 4 },
      { substanceId: 'oxygen', coefficient: 3 },
    ],
    products: [{ substanceId: 'ironOxide', coefficient: 2 }],
    effects: [{ type: 'colourChange', fromHex: '#8a8f98', toHex: '#8b4a2f' }],
  },

  // ------------------------------------------------------------------
  // Ch 2 — acids, bases and salts
  // ------------------------------------------------------------------

  zincAcidHydrogen: {
    id: 'zincAcidHydrogen',
    name: 'Zinc + Sulphuric acid → Zinc sulphate + Hydrogen',
    ncertRef: 'Ch 2, §2.1.2 Activity 2.3',
    reactants: [
      { substanceId: 'zinc', coefficient: 1 },
      { substanceId: 'sulfuricAcid', coefficient: 1 },
    ],
    products: [
      { substanceId: 'zincSulfate', coefficient: 1 },
      { substanceId: 'hydrogen', coefficient: 1 },
    ],
    effects: [
      { type: 'gasEvolved', substanceId: 'hydrogen' },
      // −143 kJ/mol, but granulated zinc takes its time, so the heat comes out
      // over minutes and some of it escapes as it goes. The observation is
      // that the tube becomes distinctly warm to hold, not that it boils.
      { type: 'tempDelta', celsius: 8 },
    ],
  },

  metalOxideWithAcid: {
    id: 'metalOxideWithAcid',
    name: 'Copper(II) oxide + Hydrochloric acid → Copper(II) chloride + Water',
    ncertRef: 'Ch 2, §2.1.5 Activity 2.7',
    reactants: [
      { substanceId: 'copperOxide', coefficient: 1 },
      { substanceId: 'hydrochloricAcid', coefficient: 2 },
    ],
    products: [
      { substanceId: 'copperChloride', coefficient: 1 },
      { substanceId: 'water', coefficient: 1 },
    ],
    effects: [
      // The black powder disappears and the liquid turns blue-green: a metal
      // oxide behaving as a base.
      { type: 'colourChange', fromHex: '#33302f', toHex: '#3f9fa8' },
      // And behaving as a base thermally too. This is a neutralisation, so it
      // gives out heat like one — around 60 kJ/mol, a few degrees at the scale
      // of the activity.
      { type: 'tempDelta', celsius: 5 },
    ],
  },

  copperSulfateDehydration: {
    id: 'copperSulfateDehydration',
    name: 'Hydrated copper sulphate → Anhydrous copper sulphate + Water',
    ncertRef: 'Ch 2, §2.4.4 Activity 2.10',
    requires: 'heat',
    conditions: ['heat'],
    // Endothermic (+78 kJ/mol): driving water out of a crystal costs energy,
    // which is exactly why it has to be heated and why adding the water back
    // gives the heat out again.
    runsAtC: 250,
    reactants: [{ substanceId: 'copperSulfateHydrate', coefficient: 1 }],
    products: [
      { substanceId: 'copperSulfateAnhydrous', coefficient: 1 },
      { substanceId: 'water', coefficient: 5 },
    ],
    effects: [{ type: 'colourChange', fromHex: '#2f6fd6', toHex: '#eef0ee' }],
  },

  plasterOfParisSetting: {
    id: 'plasterOfParisSetting',
    name: 'Plaster of Paris + Water → Gypsum',
    ncertRef: 'Ch 2, §2.4.4',
    reactants: [
      { substanceId: 'plasterOfParis', coefficient: 1 },
      { substanceId: 'water', coefficient: 3 },
    ],
    products: [{ substanceId: 'gypsum', coefficient: 2 }],
    effects: [
      // Hydration is exothermic, and a setting plaster cast is warm to the
      // hand — the same physics as slaking quicklime, an order of magnitude
      // gentler. Anyone who has had a limb set has felt this.
      { type: 'tempDelta', celsius: 8 },
      // The water is absorbed rather than left behind: the paste hardens right
      // through into a single mass. See `sets` for why this is not the same
      // claim as a precipitate.
      { type: 'sets', substanceId: 'gypsum' },
    ],
  },

  // ------------------------------------------------------------------
  // Ch 3 — metals and non-metals
  // ------------------------------------------------------------------

  sodiumWithWater: {
    id: 'sodiumWithWater',
    name: 'Sodium + Water → Sodium hydroxide + Hydrogen',
    ncertRef: 'Ch 3, §3.2.2',
    reactants: [
      { substanceId: 'sodium', coefficient: 2 },
      { substanceId: 'water', coefficient: 2 },
    ],
    products: [
      { substanceId: 'sodiumHydroxide', coefficient: 2 },
      { substanceId: 'hydrogen', coefficient: 1 },
    ],
    effects: [
      { type: 'gasEvolved', substanceId: 'hydrogen' },
      { type: 'tempDelta', celsius: 30 },
      // So exothermic that the hydrogen it releases catches fire — the reason
      // sodium is kept under kerosene.
      { type: 'flame', colourHex: '#f5b642' },
    ],
  },

  thermitReaction: {
    id: 'thermitReaction',
    name: 'Iron(III) oxide + Aluminium → Aluminium oxide + Iron',
    ncertRef: 'Ch 3, §3.2.4',
    requires: 'heat',
    conditions: ['ignite with a magnesium fuse'],
    reactants: [
      { substanceId: 'ironOxide', coefficient: 1 },
      { substanceId: 'aluminium', coefficient: 2 },
    ],
    products: [
      { substanceId: 'aluminiumOxide', coefficient: 1 },
      { substanceId: 'iron', coefficient: 2 },
    ],
    effects: [
      { type: 'flame', colourHex: '#ffcf6b' },
      { type: 'molten', substanceId: 'iron' },
      // Hot enough to melt the iron it produces — which is the whole reason it
      // is used to weld railway track, and which sets a floor under this
      // number: iron melts at 1538 °C, so anything lower would contradict the
      // molten pool in the crucible. A thermit reaction peaks around 2500 °C.
      // Far beyond any laboratory thermometer, so the bench reports it without
      // drawing one.
      { type: 'tempDelta', celsius: 2475 },
    ],
  },

  // ------------------------------------------------------------------
  // Ch 4 — carbon and its compounds
  // ------------------------------------------------------------------

  ethanolOxidation: {
    id: 'ethanolOxidation',
    name: 'Ethanol + Oxygen → Ethanoic acid + Water',
    ncertRef: 'Ch 4, §4.4.1',
    requires: 'catalyst',
    conditions: ['alkaline KMnO₄, warmed'],
    reactants: [
      { substanceId: 'ethanol', coefficient: 1 },
      { substanceId: 'oxygen', coefficient: 1 },
    ],
    products: [
      { substanceId: 'ethanoicAcid', coefficient: 1 },
      { substanceId: 'water', coefficient: 1 },
    ],
    effects: [
      // The purple of the permanganate is discharged as it does the oxidising —
      // the standard way of telling the reaction has finished.
      { type: 'indicator', name: 'Alkaline KMnO₄', beforeHex: '#8b3fd6', afterHex: '#f4f6f8' },
      // Oxidations give out heat, this one included, though it is run warm on
      // a water bath so the rise is on top of that rather than from the room.
      { type: 'tempDelta', celsius: 4 },
    ],
  },

  hydrogenationOfOil: {
    id: 'hydrogenationOfOil',
    name: 'Oleic acid + Hydrogen → Stearic acid',
    ncertRef: 'Ch 4, §4.3.3',
    requires: 'catalyst',
    conditions: ['nickel catalyst'],
    reactants: [
      { substanceId: 'oleicAcid', coefficient: 1 },
      { substanceId: 'hydrogen', coefficient: 1 },
    ],
    products: [{ substanceId: 'stearicAcid', coefficient: 1 }],
    effects: [
      // An unsaturated liquid oil becoming a saturated solid fat: vanaspati.
      { type: 'colourChange', fromHex: '#e8d47a', toHex: '#f2ead0' },
      // Adding hydrogen across a double bond releases about 120 kJ/mol.
      // Industrial hydrogenators have to be cooled, not heated.
      { type: 'tempDelta', celsius: 6 },
    ],
  },

  methaneSubstitution: {
    id: 'methaneSubstitution',
    name: 'Methane + Chlorine → Chloromethane + Hydrogen chloride',
    ncertRef: 'Ch 4, §4.3.4',
    requires: 'light',
    conditions: ['sunlight'],
    reactants: [
      { substanceId: 'methane', coefficient: 1 },
      { substanceId: 'chlorine', coefficient: 1 },
    ],
    products: [
      { substanceId: 'chloromethane', coefficient: 1 },
      { substanceId: 'hydrochloricAcid', coefficient: 1 },
    ],
    effects: [
      { type: 'colourChange', fromHex: '#d6e6ab', toHex: '#eef2f6' },
      // Free-radical chlorination gives out about 100 kJ/mol. In bright
      // sunlight the chain runs away and the mixture explodes; in diffused
      // light it just warms.
      { type: 'tempDelta', celsius: 4 },
    ],
  },

  esterification: {
    id: 'esterification',
    name: 'Ethanoic acid + Ethanol → Ethyl ethanoate + Water',
    ncertRef: 'Ch 4, §4.4.1',
    requires: 'catalyst',
    conditions: ['a few drops of concentrated H₂SO₄, warmed'],
    reactants: [
      { substanceId: 'ethanoicAcid', coefficient: 1 },
      { substanceId: 'ethanol', coefficient: 1 },
    ],
    products: [
      { substanceId: 'ethylEthanoate', coefficient: 1 },
      { substanceId: 'water', coefficient: 1 },
    ],
    // No `tempDelta`: esterification is very nearly thermoneutral (a couple of
    // kJ/mol either way, depending on whose data you take), which is unusual
    // enough to be worth stating. The warming in the instructions is applied
    // from outside to get it moving, not given out by the reaction.
    effects: [{ type: 'odour', note: 'a sweet, fruity smell — the ester' }],
  },

  soapScumInHardWater: {
    id: 'soapScumInHardWater',
    name: 'Soap + Calcium chloride → Calcium stearate (scum) + Sodium chloride',
    ncertRef: 'Ch 4, §4.4.2',
    reactants: [
      { substanceId: 'sodiumStearate', coefficient: 2 },
      { substanceId: 'calciumChloride', coefficient: 1 },
    ],
    products: [
      { substanceId: 'calciumStearate', coefficient: 1 },
      { substanceId: 'sodiumChloride', coefficient: 2 },
    ],
    // The curdy solid that forms instead of a lather — why soap is useless in
    // hard water and a detergent is not. No measurable heat: precipitating a
    // soap is worth a small fraction of a degree in a basin of wash water.
    effects: [{ type: 'precipitate', substanceId: 'calciumStearate' }],
  },
};
