import type { SimRegistryEntry } from './types.js';

/**
 * Ch 4 §4.1-4.2 — the structure of carbon compounds, all against the molecule
 * bench. Every entry names skeletons; not one of them lists a hydrogen or a
 * coordinate, because both come out of valency and layout.
 */
export const STRUCTURE_ENTRIES: Record<string, SimRegistryEntry> = {
  'C-39': {
    id: 'C-39',
    template: 'molecule-bench',
    config: {
      id: 'C-39',
      title: 'Covalent Bonds — Sharing Electrons',
      representation: 'electron-dot',
      allowRepresentationChoice: true,
      molecules: [
        { value: 'h2', label: 'Hydrogen, H₂', skeleton: { chain: 2, element: 'H' }, note: 'One electron each, shared: a single bond, and both atoms now count two — the helium arrangement.' },
        { value: 'o2', label: 'Oxygen, O₂', skeleton: { chain: 2, element: 'O', chainBonds: [2] }, note: 'Six outer electrons each. Sharing two pairs gets both to eight, so oxygen forms a double bond.' },
        { value: 'n2', label: 'Nitrogen, N₂', skeleton: { chain: 2, element: 'N', chainBonds: [3] }, note: 'Five outer electrons each, three pairs shared. A triple bond, and the reason nitrogen gas is so unreactive.' },
        { value: 'h2o', label: 'Water, H₂O', skeleton: { chain: 1, element: 'O' }, note: 'Oxygen needs two more electrons, so it bonds to two hydrogens — and keeps two lone pairs to itself.' },
        { value: 'nh3', label: 'Ammonia, NH₃', skeleton: { chain: 1, element: 'N' }, note: 'Nitrogen needs three, so three hydrogens, leaving one lone pair.' },
        { value: 'ch4', label: 'Methane, CH₄', skeleton: { chain: 1 }, note: 'Carbon needs four and has four to share, so all eight of its outer electrons are in bonds and there are no lone pairs at all.' },
      ],
      hint: 'Switch between the two ways of drawing it. The dots are the electrons themselves; a line is just shorthand for one shared pair.',
    },
    explanation: {
      concept: 'Atoms of non-metals cannot easily lose or gain electrons, so they *share* them instead. A shared pair of electrons is a covalent bond, and it lets both atoms count a full outer shell.',
      keyPoints: [
        'A single bond is one shared pair, a double bond two, and a triple bond three.',
        'Every atom is aiming for the nearest noble gas arrangement — two electrons for hydrogen, eight for the rest.',
        'Outer electrons that are not shared stay as lone pairs. Oxygen in water keeps two; carbon in methane keeps none.',
        'Covalent compounds have low melting and boiling points, because the molecules attract each other only weakly even though the bonds inside them are strong.',
        'They generally do not conduct electricity: sharing electrons produces no ions and leaves no free charges.',
      ],
      ncertRef: 'NCERT Ch 4, §4.1, Fig 4.3-4.6',
    },
  },

  'C-40': {
    id: 'C-40',
    template: 'molecule-bench',
    config: {
      id: 'C-40',
      title: 'Tetravalency and Catenation',
      chainLength: { min: 1, max: 8, default: 4, step: 1 },
      allowRing: true,
      allowRepresentationChoice: true,
      hint: 'Add carbons and watch the hydrogens look after themselves — nothing here places them. Every carbon ends up with exactly four bonds because that is the rule the picture is built from.',
    },
    explanation: {
      concept: 'Carbon has four outer electrons, so it forms four bonds — it is tetravalent. It is also unusually happy to bond to other carbons, so those four bonds can build chains and rings of any length. That property is called catenation.',
      keyPoints: [
        'Every carbon in every structure has exactly four bonds. Count them on any atom in the diagram.',
        'Catenation is why there are millions of carbon compounds and only a handful for most other elements.',
        'A chain of n carbons with only single bonds carries 2n+2 hydrogens — check the formula readout as you lengthen it.',
        'Close the chain into a ring and two hydrogens are lost, because the two end carbons now bond to each other instead: CₙH₂ₙ.',
        'Carbon-carbon bonds are strong and stable, which is why these compounds do not fall apart on their own.',
        'Silicon can catenate too, but only to about eight atoms. Carbon has no such limit.',
      ],
      formula: 'Alkane CₙH₂ₙ₊₂      Ring CₙH₂ₙ',
      ncertRef: 'NCERT Ch 4, §4.2',
    },
  },

  'C-41': {
    id: 'C-41',
    template: 'molecule-bench',
    config: {
      id: 'C-41',
      title: 'Saturated and Unsaturated Compounds',
      chainLength: { min: 2, max: 6, default: 2, step: 1 },
      allowBondOrder: true,
      allowRepresentationChoice: true,
      hint: 'Change the first bond from single to double to triple. Two hydrogens leave each time — the carbons are using those electrons on each other instead.',
    },
    explanation: {
      concept: 'A compound with only single carbon-carbon bonds is holding as much hydrogen as it possibly can, and is called saturated. Put a double or triple bond in and it holds less — it is unsaturated.',
      keyPoints: [
        'Ethane C₂H₆ is saturated; ethene C₂H₄ has a double bond; ethyne C₂H₂ has a triple bond.',
        'Each extra bond between the two carbons costs two hydrogens, because those electrons are now shared with the neighbouring carbon instead.',
        'Alkanes end in -ane, alkenes in -ene, and alkynes in -yne.',
        'Unsaturated compounds add things across the double or triple bond — that is how vegetable oil is hydrogenated into ghee.',
        'Saturated compounds cannot do that; they undergo substitution instead, where an atom is swapped out rather than added on.',
        'Saturated hydrocarbons burn with a clean blue flame; unsaturated ones burn with a yellow, sooty one.',
      ],
      formula: 'Alkane CₙH₂ₙ₊₂      Alkene CₙH₂ₙ      Alkyne CₙH₂ₙ₋₂',
      ncertRef: 'NCERT Ch 4, §4.2.1',
    },
  },

  'C-42': {
    id: 'C-42',
    template: 'molecule-bench',
    config: {
      id: 'C-42',
      title: 'Isomers — Same Formula, Different Structure',
      molecules: [
        { value: 'butane', label: 'n-Butane', skeleton: { chain: 4 }, note: 'Four carbons in a straight chain.' },
        { value: 'isobutane', label: 'Isobutane (2-methylpropane)', skeleton: { chain: 3, branches: [{ at: 2, group: 'CH3' }] }, note: 'Three in a chain with the fourth branching off the middle. Same C₄H₁₀, different molecule.' },
        { value: 'pentane', label: 'n-Pentane', skeleton: { chain: 5 }, note: 'Five in a straight chain.' },
        { value: 'isopentane', label: 'Isopentane (2-methylbutane)', skeleton: { chain: 4, branches: [{ at: 2, group: 'CH3' }] }, note: 'A four-carbon chain with a branch.' },
        {
          value: 'neopentane',
          label: 'Neopentane (2,2-dimethylpropane)',
          skeleton: { chain: 3, branches: [{ at: 2, group: 'CH3' }, { at: 2, group: 'CH3' }] },
          note: 'Two branches on the same carbon. All three are C₅H₁₂.',
        },
      ],
      allowRepresentationChoice: true,
      hint: 'Watch the formula readout as you switch between them. It does not change — only the way the atoms are joined does.',
    },
    explanation: {
      concept: 'Compounds with the same molecular formula but different structures are called isomers. Because the atoms are joined up differently, they are genuinely different substances with different properties.',
      keyPoints: [
        'n-Butane and isobutane are both C₄H₁₀ — the formula readout is identical for both.',
        'They boil at different temperatures: n-butane at about −0.5 °C, isobutane at about −12 °C. A branched chain packs together less well.',
        'The first three alkanes — methane, ethane and propane — have no isomers. There is only one way to join up that few carbons.',
        'Butane has two isomers, pentane three, and the number grows very quickly after that.',
        'Isomerism is another consequence of catenation: carbon chains can branch, so there is more than one skeleton for the same set of atoms.',
      ],
      ncertRef: 'NCERT Ch 4, §4.2.2',
    },
  },

  'C-44': {
    id: 'C-44',
    template: 'molecule-bench',
    config: {
      id: 'C-44',
      title: 'Functional Groups',
      chainLength: { min: 1, max: 5, default: 2, step: 1 },
      groups: [
        { value: 'OH', label: 'Alcohol — OH' },
        { value: 'double-O', label: 'Aldehyde / ketone — a doubled O' },
        { value: 'Cl', label: 'Halogen — Cl' },
        { value: 'Br', label: 'Halogen — Br' },
        { value: 'NH2', label: 'Amine — NH₂' },
      ],
      allowRepresentationChoice: true,
      hint: 'Pick a group and change the chain length. The group is what decides how the compound behaves; the chain length only decides its name.',
    },
    explanation: {
      concept: 'Replace a hydrogen on a hydrocarbon with a group of atoms and the compound gets a whole new set of chemical properties. That group is called a functional group, and it is what the chemistry of the compound is really about.',
      keyPoints: [
        'The hydrocarbon chain is fairly unreactive. Almost everything a compound does chemically comes from its functional group.',
        '—OH is an alcohol, —CHO an aldehyde, —COOH a carboxylic acid, and a doubled O in the middle of a chain is a ketone.',
        'Naming: take the chain length (meth-, eth-, prop-, but-, pent-) and add the group’s ending — so a two-carbon chain with —OH is ethanol.',
        'A group’s bonds come out of valency too. Oxygen forms two bonds, so an —OH group is one bond to the chain and one to a hydrogen.',
        'Compounds sharing a functional group and differing by a —CH₂— form a homologous series, and their properties change gradually along it.',
      ],
      ncertRef: 'NCERT Ch 4, §4.2.5, Table 4.3',
    },
  },
};
