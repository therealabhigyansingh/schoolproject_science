# Simulation Inventory — CBSE / NCERT Class 10 Science

Source of truth: NCERT Class 10 Science (rationalised edition, "Reprint 2026-27"), chapters
`jesc101`–`jesc113`. **13 chapters, 111 numbered Activities.** Mathematics material excluded.

Chapter 8 is **Heredity** only — the rationalised edition removed Evolution, Periodic
Classification, Sources of Energy, and Management of Natural Resources. Do not build content
for those.

## Tiering

Not every figure deserves a full simulation. Building 200 "simulations" is how this project
dies. Three tiers, and the tier is a property recorded in each sim's manifest:

| Tier | Name | What it is | Cost |
|---|---|---|---|
| **T1** | Simulation | Free parameters, solver-backed, non-scripted outcomes | 3–6 days |
| **T2** | Interactive diagram | Animated, driven by a timeline + a few controls; outcomes authored | 1–2 days |
| **T3** | Annotated figure | Static accurate SVG + annotation track + hotspots | 2–5 hours |

The tier recorded below is the *pedagogically correct* treatment, not a commitment. The
totals at the bottom show what that ideal costs, and it is more than one team can build —
which is exactly why the roadmap defines a v1 subset and ships several concepts one tier
lower than ideal at first.

A T3 can be promoted to T2/T1 later without rework **if** it is built on the scene-graph +
anchor conventions from day one. That is the whole reason the anchor system exists.

---

## Physics

### Ch 9 — Light: Reflection and Refraction (13 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| P-01 | Laws of reflection — plane mirror, draggable incident ray | T1 | `optics`, `annotate` |
| P-02 | Concave mirror: all 6 object positions, live ray diagram | T1 | `optics`, `annotate`, `optical-bench` |
| P-03 | Convex mirror: image formation + field of view | T1 | `optics`, `optical-bench` |
| P-04 | Mirror formula & magnification explorer (1/v + 1/u = 1/f) | T1 | `optics`, `plot`, `measure` |
| P-05 | New Cartesian sign convention trainer | T2 | `annotate`, `measure` |
| P-06 | Focal length by distant object method (Activity 9.2) | T2 | `optics`, `lab-kit` |
| P-07 | Refraction through a rectangular glass slab, lateral shift | T1 | `optics`, `measure` |
| P-08 | Snell's law / refractive index explorer + critical angle & TIR | T1 | `optics`, `plot` |
| P-09 | Apparent depth — coin in beaker, bent pencil | T2 | `optics` |
| P-10 | Convex lens: 6 object positions, live ray diagram | T1 | `optics`, `optical-bench` |
| P-11 | Concave lens ray diagram | T1 | `optics`, `optical-bench` |
| P-12 | Lens formula, magnification, power (dioptre) | T1 | `optics`, `plot` |
| P-13 | Lens/mirror combination bench (free build) | T1 | `optics`, `optical-bench` |

### Ch 10 — The Human Eye and the Colourful World (2 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| P-14 | Human eye anatomy — layered, labelled, cutaway | T3 | `anatomy`, `annotate` |
| P-15 | Power of accommodation — ciliary muscle ↔ lens curvature ↔ focus | T1 | `optics`, `anatomy`, `processGraph` |
| P-16 | Myopia + correction (concave lens), far point slider | T1 | `optics`, `anatomy`, `compare` |
| P-17 | Hypermetropia + correction (convex lens), near point slider | T1 | `optics`, `anatomy`, `compare` |
| P-18 | Presbyopia / bifocal lens | T2 | `optics`, `anatomy` |
| P-19 | Refraction through a prism — angle of deviation vs angle of incidence | T1 | `optics`, `plot` |
| P-20 | Dispersion of white light, wavelength-dependent n | T1 | `optics`, `waves` |
| P-21 | Recombination of spectrum (second inverted prism) | T2 | `optics`, `waves` |
| P-22 | Rainbow formation inside a single raindrop → sky-scale rainbow | T1 | `optics`, `waves`, `particles` |
| P-23 | Atmospheric refraction — twinkling stars, apparent star position | T2 | `optics`, `fields` (n-gradient) |
| P-24 | Advanced sunrise / delayed sunset, flattened sun | T2 | `optics`, `fields` |
| P-25 | Tyndall effect — colloid beam, particle size slider | T1 | `particles`, `waves` |
| P-26 | Rayleigh scattering — blue sky / red sunset, path-length slider | T1 | `waves`, `particles` |

### Ch 11 — Electricity (6 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| P-27 | Free circuit builder (cells, resistors, switch, ammeter, voltmeter) | T1 | `circuits`, `circuit-canvas`, `measure` |
| P-28 | Ohm's law — V–I graph plotted live from the built circuit | T1 | `circuits`, `plot` |
| P-29 | Resistance vs length / area / material / temperature | T1 | `circuits`, `plot`, `particles` (electrons) |
| P-30 | Electron drift visualisation inside a conductor | T2 | `particles`, `fields` |
| P-31 | Resistors in series — current constant, V divides | T1 | `circuits`, `annotate` |
| P-32 | Resistors in parallel — V constant, I divides | T1 | `circuits`, `annotate` |
| P-33 | Mixed series–parallel network solver (Fig 11.12 class) | T1 | `circuits` |
| P-34 | Heating effect H = I²Rt — filament, thermal readout | T1 | `circuits`, `processGraph` |
| P-35 | Fuse / overload / short circuit | T2 | `circuits`, `annotate` |
| P-36 | Electric power & energy bill calculator (kWh) | T2 | `circuits`, `plot` |

### Ch 12 — Magnetic Effects of Electric Current (7 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| P-37 | Oersted — compass deflection vs current direction & magnitude | T1 | `fields`, `circuits` |
| P-38 | Bar magnet field lines, iron filings, movable compass probe | T1 | `fields`, `particles` |
| P-39 | Field due to a straight conductor + right-hand thumb rule | T1 | `fields`, `annotate` |
| P-40 | Field due to a circular loop | T1 | `fields` |
| P-41 | Solenoid field + electromagnet, core & turns sliders | T1 | `fields`, `particles` |
| P-42 | Force on a current-carrying conductor, Fleming's left-hand rule | T1 | `fields`, `mechanics`, `annotate` |
| P-43 | DC electric motor — split-ring commutation, cutaway | T1 | `fields`, `mechanics`, `anatomy` |
| P-44 | Electromagnetic induction (Faraday) — magnet through coil | T1 | `fields`, `mechanics`, `plot` |
| P-45 | AC / DC generator, output waveform | T1 | `fields`, `mechanics`, `plot` |
| P-46 | Domestic wiring — live/neutral/earth, MCB, earthing fault | T2 | `circuits`, `annotate` |

---

## Chemistry

### Ch 1 — Chemical Reactions and Equations (11 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| C-01 | Chemical equation balancer (input, validate, auto-balance, step hints) | T1 | `balancer`, `annotate` |
| C-02 | Magnesium ribbon burning → MgO (Activity 1.1) | T2 | `reactions`, `particles`, `lab-kit` |
| C-03 | Combination: CaO + H₂O → Ca(OH)₂, exothermic temp readout | T2 | `reactions`, `vessel`, `measure` |
| C-04 | Decomposition: heating FeSO₄·7H₂O, colour + odour cues | T2 | `reactions`, `vessel`, `lab-kit` |
| C-05 | Decomposition: heating Pb(NO₃)₂, brown NO₂ evolution | T2 | `reactions`, `particles`, `lab-kit` |
| C-06 | Electrolysis of water — 2:1 gas volumes, gas tests | T1 | `reactions`, `particles`, `circuits`, `vessel` |
| C-07 | Photolysis of AgCl (white → grey) | T3 | `reactions`, `vessel` |
| C-08 | Displacement: Fe nail in CuSO₄, colour shift + deposit | T1 | `reactions`, `vessel`, `reactivity-series` |
| C-09 | Double displacement: Na₂SO₄ + BaCl₂ → BaSO₄ precipitate | T1 | `reactions`, `particles`, `vessel` |
| C-10 | Redox: Cu → CuO → Cu, oxidation/reduction labelling | T2 | `reactions`, `annotate` |
| C-11 | Corrosion of iron — O₂ + moisture, time-lapse | T2 | `reactions`, `processGraph` |
| C-12 | Rancidity — oxidation of fats, antioxidant/N₂ flush comparison | T3 | `reactions`, `compare` |

### Ch 2 — Acids, Bases and Salts (15 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| C-13 | Indicator lab — litmus, methyl orange, phenolphthalein, olfactory | T1 | `pH`, `vessel`, `indicators` |
| C-14 | Acid + metal → H₂, soap-bubble pop test | T1 | `reactions`, `particles`, `lab-kit` |
| C-15 | Metal carbonate/hydrogencarbonate + acid → CO₂ → limewater milky | T1 | `reactions`, `particles`, `lab-kit` |
| C-16 | Neutralisation titration with live pH curve | T1 | `pH`, `vessel`, `plot` |
| C-17 | Metal oxide + acid, non-metal oxide + base | T2 | `reactions`, `vessel` |
| C-18 | Ionisation in water — H₃O⁺ / OH⁻ particle view, why dry HCl fails | T1 | `pH`, `particles` |
| C-19 | Dilution — exothermic, acid-into-water safety sim | T2 | `pH`, `vessel`, `measure` |
| C-20 | Universal pH scale explorer + everyday substances | T1 | `pH`, `indicators` |
| C-21 | pH in daily life — tooth decay, soil, antacids, bee sting | T2 | `pH`, `anatomy` |
| C-22 | Chlor-alkali process, three product branches | T2 | `reactions`, `circuits`, `annotate` |
| C-23 | Water of crystallisation — CuSO₄·5H₂O ⇄ anhydrous | T2 | `reactions`, `vessel` |
| C-24 | Plaster of Paris ⇄ gypsum | T3 | `reactions`, `annotate` |
| C-25 | Salt family / parent acid–base mapper | T3 | `pH`, `reactions` |

### Ch 3 — Metals and Non-metals (14 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| C-26 | Physical property bench — malleability, ductility, sonority, lustre | T2 | `mechanics`, `lab-kit` |
| C-27 | Electrical & thermal conductivity tester | T1 | `circuits`, `processGraph` |
| C-28 | Metals burnt in air — flame colour, oxide nature, amphoteric oxides | T2 | `reactions`, `particles` |
| C-29 | Metal + water / steam reactivity comparison rig | T1 | `reactions`, `vessel`, `compare` |
| C-30 | Metal + acid, H₂ evolution rate as reactivity proxy | T1 | `reactions`, `particles`, `plot` |
| C-31 | Displacement in salt solutions → derive the reactivity series | T1 | `reactions`, `reactivity-series` |
| C-32 | Ionic bond formation Na + Cl → NaCl, electron transfer | T1 | `molecular`, `particles` |
| C-33 | Properties of ionic compounds — melting point, conduction in melt/solution | T1 | `molecular`, `circuits`, `particles` |
| C-34 | Extraction pipeline: ore → concentration → roasting/calcination → reduction | T2 | `reactions`, `processGraph`, `annotate` |
| C-35 | Thermit reaction for railway tracks | T2 | `reactions`, `particles` |
| C-36 | Electrolytic refining of copper | T1 | `reactions`, `circuits`, `particles` |
| C-37 | Corrosion prevention — painting, oiling, galvanising, alloying | T2 | `reactions`, `compare` |
| C-38 | Alloy composition explorer (brass, bronze, solder, amalgam) | T3 | `molecular`, `annotate` |

### Ch 4 — Carbon and its Compounds (13 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| C-39 | Covalent bond builder — electron-dot for H₂, O₂, N₂, H₂O, NH₃, CH₄ | T1 | `molecular`, `annotate` |
| C-40 | Tetravalency & catenation — build chains, branches, rings | T1 | `molecular` |
| C-41 | Saturated vs unsaturated — single/double/triple bond viewer | T1 | `molecular` |
| C-42 | Isomer explorer (C₄, C₅ structural isomers) | T1 | `molecular` |
| C-43 | Homologous series generator + property trends (bp/mp vs n) | T1 | `molecular`, `plot` |
| C-44 | Functional group tagger + IUPAC nomenclature trainer | T1 | `molecular`, `annotate` |
| C-45 | Combustion — sooty vs clean flame, O₂ supply slider | T1 | `reactions`, `particles` |
| C-46 | Oxidation: ethanol → ethanoic acid (alkaline KMnO₄ / acidified K₂Cr₂O₇) | T2 | `reactions`, `vessel` |
| C-47 | Addition reaction — hydrogenation of unsaturated oil, Ni catalyst | T2 | `molecular`, `reactions` |
| C-48 | Substitution reaction — CH₄ + Cl₂ in sunlight | T2 | `molecular`, `reactions` |
| C-49 | Esterification & saponification | T2 | `molecular`, `reactions`, `vessel` |
| C-50 | Soap micelle formation & cleaning action (animated, cross-section) | T1 | `particles`, `molecular`, `annotate` |
| C-51 | Hard water & scum — soap vs detergent comparison | T2 | `reactions`, `compare`, `particles` |

---

## Biology

### Ch 5 — Life Processes (8 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| B-01 | Leaf cross-section — layered, zoomable to chloroplast | T3 | `anatomy`, `annotate` |
| B-02 | Stomata — guard cell turgor open/close, water & CO₂/O₂ exchange | T1 | `anatomy`, `processGraph`, `particles` |
| B-03 | Photosynthesis — light/CO₂/water/chlorophyll sliders → O₂ + glucose rate | T1 | `processGraph`, `particles`, `plot` |
| B-04 | Starch test on a variegated leaf (Activity 5.2) | T2 | `anatomy`, `reactions` |
| B-05 | CO₂ is necessary — KOH control setup (Activity 5.3) | T2 | `anatomy`, `compare` |
| B-06 | Nutrition in Amoeba — pseudopodia, food vacuole, egestion | T2 | `cell`, `particles` |
| B-07 | Human alimentary canal — peristalsis, per-region enzyme & pH | T1 | `anatomy`, `rhythm`, `processGraph` |
| B-08 | Villi & absorption — surface area vs uptake | T2 | `anatomy`, `processGraph`, `particles` |
| B-09 | Respiration pathways — glucose → aerobic / lactic acid / ethanol, ATP yield | T1 | `processGraph`, `plot`, `compare` |
| B-10 | Human respiratory system + alveolar gas exchange | T1 | `anatomy`, `rhythm`, `particles`, `processGraph` |
| B-11 | Human heart — four chambers, valves, double circulation | T1 | `anatomy`, `rhythm`, `particles`, `processGraph` |
| B-12 | Blood vessel comparison — artery / vein / capillary | T3 | `anatomy`, `annotate` |
| B-13 | O₂ / CO₂ transport by haemoglobin, oxygenation state colour | T2 | `particles`, `processGraph` |
| B-14 | Transpiration pull — water column, xylem, humidity/wind sliders | T1 | `processGraph`, `particles`, `growth` |
| B-15 | Translocation in phloem — source→sink pressure flow | T2 | `processGraph`, `particles` |
| B-16 | Nephron — filtration, reabsorption, urine formation | T1 | `anatomy`, `processGraph`, `particles` |
| B-17 | Dialysis machine vs kidney | T2 | `processGraph`, `compare` |

### Ch 6 — Control and Coordination (4 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| B-18 | Neuron structure + impulse propagation along axon | T1 | `anatomy`, `particles`, `processGraph` |
| B-19 | Synapse — neurotransmitter release across the cleft | T1 | `particles`, `processGraph` |
| B-20 | Reflex arc — receptor → spinal cord → effector, with timing | T1 | `anatomy`, `processGraph`, `annotate` |
| B-21 | Human brain — fore/mid/hind regions, function hotspots | T3 | `anatomy`, `annotate` |
| B-22 | Muscle contraction — protein shape change | T2 | `anatomy`, `mechanics` |
| B-23 | Phototropism, geotropism, hydrotropism, chemotropism | T1 | `growth`, `fields`, `annotate` |
| B-24 | Mimosa (sensitive plant) touch response — turgor loss | T2 | `anatomy`, `processGraph` |
| B-25 | Plant hormones — auxin / gibberellin / cytokinin / ABA dosing | T1 | `growth`, `processGraph` |
| B-26 | Endocrine gland map + hormone targets | T3 | `anatomy`, `annotate` |
| B-27 | Feedback control — insulin ↔ blood glucose, thyroxine ↔ iodine | T1 | `processGraph`, `plot` |

### Ch 7 — How do Organisms Reproduce? (7 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| B-28 | Binary fission in Amoeba | T2 | `cell` |
| B-29 | Multiple fission in Plasmodium | T2 | `cell`, `particles` |
| B-30 | Fragmentation (Spirogyra) & regeneration (Planaria) — cut-and-observe | T1 | `cell`, `growth` |
| B-31 | Budding in Hydra and in yeast | T2 | `cell`, `growth` |
| B-32 | Vegetative propagation — Bryophyllum, layering, grafting, tissue culture | T2 | `growth`, `anatomy` |
| B-33 | Spore formation in Rhizopus — sporangium burst & dispersal | T2 | `growth`, `particles` |
| B-34 | Flower LS — parts, then pollination → pollen tube → fertilisation | T1 | `anatomy`, `growth`, `annotate` |
| B-35 | Seed structure & germination time-lapse | T2 | `growth`, `anatomy` |
| B-36 | Human male reproductive system | T3 | `anatomy`, `annotate` |
| B-37 | Human female reproductive system | T3 | `anatomy`, `annotate` |
| B-38 | Menstrual cycle — hormone curves synced to uterine lining | T1 | `rhythm`, `processGraph`, `plot` |
| B-39 | Fertilisation, cleavage, implantation, placental exchange | T1 | `cell`, `processGraph`, `particles` |
| B-40 | Contraception methods — mechanism comparison | T2 | `anatomy`, `compare` |

### Ch 8 — Heredity (2 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| B-41 | Monohybrid cross — F1 / F2, 3:1 ratio, interactive Punnett square | T1 | `genetics` |
| B-42 | Dihybrid cross — 9:3:3:1, independent assortment | T1 | `genetics` |
| B-43 | Dominant vs recessive trait explorer (earlobes, height, seed shape) | T1 | `genetics`, `anatomy` |
| B-44 | Large-N cross sampler — observed ratio converges to expected | T1 | `genetics`, `plot` |
| B-45 | Sex determination XX / XY | T2 | `genetics`, `annotate` |

### Ch 13 — Our Environment (9 activities)

| # | Sim | Tier | Engines / systems |
|---|---|---|---|
| B-46 | Food chain builder + trophic levels | T1 | `ecology`, `annotate` |
| B-47 | 10% energy flow pyramid, unidirectional loss | T1 | `ecology`, `plot`, `particles` |
| B-48 | Food web — remove a species, watch the cascade | T1 | `ecology`, `annotate` |
| B-49 | Biomagnification of pesticides up trophic levels | T1 | `ecology`, `plot` |
| B-50 | Biodegradable vs non-biodegradable decomposition timeline | T2 | `ecology`, `processGraph` |
| B-51 | Ozone layer — O₃ formation, CFC depletion, UV transmission | T1 | `particles`, `waves`, `reactions` |
| B-52 | Waste management / segregation & disposal routes | T3 | `ecology`, `annotate` |

---

## Totals

| Subject | Sims | T1 | T2 | T3 |
|---|---|---|---|---|
| Physics | 46 | 34 | 11 | 1 |
| Chemistry | 51 | 25 | 21 | 5 |
| Biology | 52 | 27 | 18 | 7 |
| **Total** | **149** | **86** | **50** | **13** |

At the stated per-tier costs that is roughly **86×4 + 50×1.5 + 13×0.4 ≈ 425 engineer-days
of simulation work alone**, on top of the platform. Two engineers, ~10 months, with zero
slack for design, review, or QA. This is the single most important number in the plan:
**the ideal inventory is not shippable, so the roadmap must cut, and cutting is a product
decision to make up front rather than discover in month seven.**

See `PLAN.md` § Roadmap for the v1 subset and § Suggestions for the recommended cut.
