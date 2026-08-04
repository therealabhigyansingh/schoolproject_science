# Interactive Science Platform — Development Plan

CBSE / NCERT Class 10 Science (Physics, Chemistry, Biology) as an extensible simulation
platform.

**Companion document:** [docs/SIMULATION-INVENTORY.md](docs/SIMULATION-INVENTORY.md) — the
full 149-item simulation inventory, per chapter, with tier and engine dependencies.

---

## 1. Source material

Read directly from the NCERT Class 10 Science textbook (rationalised edition, "Reprint
2026-27"), files `jesc101`–`jesc113`. Mathematics PDFs excluded as instructed.

- **13 chapters, 111 numbered Activities**
- Chemistry: Ch 1–4 · Biology: Ch 5–8, 13 · Physics: Ch 9–12
- Ch 8 is **Heredity only**. The rationalised edition removed Evolution, Periodic
  Classification of Elements, Sources of Energy, and Management of Natural Resources.
  Building those would be wasted work — confirm against your target board year before
  scoping them back in.

Activity density is very uneven, and it should drive effort allocation:

| Chapter | Activities | | Chapter | Activities |
|---|---|---|---|---|
| 2 Acids, Bases and Salts | 15 | | 13 Our Environment | 9 |
| 3 Metals and Non-metals | 14 | | 5 Life Processes | 8 |
| 4 Carbon | 13 | | 7 Reproduction | 7 |
| 9 Light | 13 | | 12 Magnetic Effects | 7 |
| 1 Chemical Reactions | 11 | | 11 Electricity | 6 |
| | | | 6 Control and Coordination | 4 |
| | | | 8 Heredity · 10 Human Eye | 2 each |

Chemistry carries 53 of the 111 activities — nearly half. The chemistry engine is therefore
*not* the third priority it might feel like; it is the highest-leverage engine in the
project. That is reflected in the roadmap.

---

## 2. The core insight this architecture is built on

The stated goal is "new simulations by combining existing engine capabilities rather than
rewriting functionality." That goal is won or lost **below** the four engines, not inside
them. Four engines alone still leave every simulation hand-wiring its own render loop,
control panel, DOM output, and timeline — which is where per-simulation code actually
accumulates.

So the architecture is five layers, and the bottom one is the real product:

```
┌──────────────────────────────────────────────────────────┐
│  5  Content        lessons, presets, assessments (data)  │
├──────────────────────────────────────────────────────────┤
│  4  Compositions   optical bench · lab bench · circuit    │
│                    canvas · anatomy viewer  (reusable)    │
├──────────────────────────────────────────────────────────┤
│  3  Engines        physics · chemistry · biology · annotate│
├──────────────────────────────────────────────────────────┤
│  2  Kernel         loop · PRNG · scene graph · params ·   │
│                    timeline · anchors · probes            │
├──────────────────────────────────────────────────────────┤
│  1  Foundation     tokens · primitives · math · testing   │
└──────────────────────────────────────────────────────────┘
```

A new simulation should be: **pick engine systems + declare parameters + assemble a scene +
attach an annotation track.** No render loop, no DOM code, no bespoke control panel. If a
simulation needs to write a `<path>` by hand, the layer below it has a gap.

**The KPI for the platform is time-to-add-a-simulation.** Measure it from phase 2 onward.
If a T2 simulation still takes more than two days by phase 4, the abstraction is wrong and
should be fixed before more content is poured on top of it.

---

## 3. Stack

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript, `strict` | Engine contracts are the product; they must be typed |
| UI | React 19 + Vite | Ecosystem, and React is kept *out* of the simulation loop |
| Rendering | SVG primary, Canvas 2D for particle layers | SVG for resolution independence and per-part control; Canvas only where node count breaks it |
| Simulation state | Plain TS classes + typed arrays, **outside React** | React re-render per frame is the #1 way this gets slow |
| UI state | Zustand | Small, no provider tree — introduced when a composition needs cross-component state; Phase 0's two pilots don't yet |
| Styling | Hand-written CSS per component, against the `tokens.css` custom-property system | See §3.1 — deviates from the original Tailwind choice |
| UI motion | CSS transitions + Motion (Framer) for chrome only | Never for simulation content — that is the kernel's job |
| Monorepo | pnpm workspaces | Enforces engine boundaries via package deps |
| Testing | Vitest (determinism + physics properties + jsdom render-smoke), Playwright (visual regression, from Phase 1) | See §9 |

**Do not adopt a general physics library** (matter.js, planck, rapier) as the core. Class 10
needs ray tracing, nodal circuit analysis, field integration, and compartment flows — almost
none of which a rigid-body engine provides — and their broad-phase collision and internal
state make bit-reproducible determinism harder to guarantee than writing the ~1500 lines
these simulations actually need.

### 3.1 Deviation: plain CSS instead of Tailwind (decided during Phase 0 build)

The original plan called for Tailwind + CSS custom properties. Implemented instead: hand-written
CSS per component (`Slider.css`, `Panel.css`, ...), imported alongside its component, entirely
against the `--brand-*`/`--accent-*`/`--sci-*`/spacing/motion custom-property system in
`packages/ui/src/tokens.css`. The token system — the part that actually matters for the
blue/yellow-vs-scientific-colour separation and theming — is unchanged from the original
design.

**Why:** Tailwind's value in a monorepo comes from utility classes doing the same job in many
call sites written by many contributors. Phase 0 has ~10 UI components, each meant to be used
everywhere rather than reimplemented — the opposite shape of what Tailwind optimises for — plus
Tailwind v4's content-scanning config across packages consumed as source (not pre-built) added
a real setup tax for no benefit at this component count. Nothing here blocks adopting Tailwind
later: the tokens are CSS custom properties either way, so a future Tailwind config would consume
the same `tokens.css` values rather than replace them. Revisit if/when the component count or
contributor count grows enough that hand-written CSS's per-file overhead starts to bite.

### Package map

```
packages/
  core-math/        vec2, matrix, solvers, integrators, seeded PRNG, colour (CIELAB)
  kernel/           loop, world, scene graph, SVG/Canvas reconciler, params,
                    timeline, anchors, probes
  engine-physics/   optics · particles · fields · circuits · mechanics · waves
  engine-chemistry/ substances · vessels · reactions · pH · balancer · molecular
  engine-biology/   anatomy · processGraph · rhythm · cell · genetics · ecology · growth
  engine-annotate/  arrows · labels · callouts · overlay tracks · auto-layout
  ui/               design system, controls, plots, layout
  compositions/     optical-bench · lab-bench · circuit-canvas · anatomy-viewer · compare
  sims/             one folder per simulation — manifest + scene + annotation track
  content/          lesson data, presets, question banks
apps/
  web/              routing, shell, lesson player, teacher mode
  authoring/        internal: anchor placement, reaction authoring, preset capture
tools/
  svg-pipeline/     Figma/Illustrator SVG → typed part component + anchor extraction
```

Dependency rule, enforced in CI: engines may depend on `kernel` and `core-math`, never on
`ui`, never on each other, never on `sims`. `engine-annotate` may depend on nothing but
`kernel` and `core-math` — this is what keeps it independent of simulation logic.

**Implementation note:** internal packages are published under the `@sci/*` npm scope
(`@sci/kernel`, `@sci/engine-physics`, ...) — a neutral placeholder chosen so package naming
wouldn't block starting the build. It is unrelated to the still-open product-naming decision
(§11.12); renaming the scope later is a find-and-replace across `package.json` files and
import specifiers, not an architectural change. Every package's `exports` field points
directly at its TypeScript source (`"./src/index.ts"`, no build step) and is consumed that
way by Vite/Vitest — `composite`/`declaration` project-reference output exists for
incremental `tsc -b` builds and editor tooling, not as the resolution path.

---

## 4. Layer 2 — the Kernel

Seven subsystems. This is the highest-value code in the repo.

### 4.1 Simulation loop
Fixed-timestep accumulator at **120 Hz sim / 60 Hz render**, with render-time interpolation
between the two most recent states. `step(dt)` receives a constant `dt` always — never a
frame delta. Rendering never mutates simulation state; stepping never touches the DOM.

### 4.2 Determinism contract
Non-negotiable, and cheap if done from commit one, expensive to retrofit:
- Every stochastic source is a **seeded PRNG** (mulberry32/PCG) owned by the sim instance.
  `Math.random()` is banned by lint rule.
- `Date.now()` / `performance.now()` never enter `step()`. Simulation time only.
- No iteration over `Set`/`Map` insertion order for anything numeric; use stable arrays.
- Same seed + same parameter vector + same step count ⇒ **bit-identical state**.

This buys: reproducible bug reports, shareable/deep-linkable simulation states, golden-file
regression tests, and identical output on a teacher's projector and a student's phone.

### 4.3 World & system graph
An ECS-lite store: entities as integer handles, components in typed arrays where hot
(particles) and object maps where not (organs, vessels). Systems declare the components
they read and write; the scheduler derives a deterministic execution order and fails loudly
on ambiguity. Not a full ECS — resist that. The point is explicit ordering, not generality.

**Implementation note on "derives a deterministic execution order":** the scheduler builds
this from *declared* read/write sets plus explicit `after` hints — a topological sort
(`scheduleSystems` in `kernel/src/world/World.ts`), not static analysis of each system's
function body (JavaScript gives no reliable way to introspect what a closure actually
touches). Two systems that both declare a write to the same component, with no `after`
hint resolving the order, throw at registration time rather than silently picking one —
that is where "fails loudly on ambiguity" actually lives. This is a smaller claim than
automatic dependency inference, and it's the honest one.

### 4.4 Parameter system
Every simulation declares its inputs as data:

```ts
defineParams({
  objectDistance: { label: 'Object distance', unit: 'cm', min: 1, max: 120,
                    default: 30, step: 0.5, sign: 'cartesian' },
  focalLength:    { label: 'Focal length',    unit: 'cm', min: 5,  max: 40, default: 15 },
  mirrorType:     { label: 'Mirror', options: ['concave', 'convex'], default: 'concave' },
})
```

One declaration produces, for free: the control panel UI, URL serialisation, presets,
teacher-locked parameters, undo/redo, assessment hooks ("set u = 2f and predict"), and
value validation. **No simulation ever hand-builds a slider.** This single system is worth
more to scalability than any of the four engines.

### 4.5 Scene graph → renderer
Simulations emit a declarative scene description; the kernel reconciles it to SVG. Layers
carry a `renderHint: 'svg' | 'canvas'` — a layer of 3000 gas particles flips to a Canvas
overlay sharing the exact same viewBox coordinate space, with no change to simulation code.
All DOM writes are batched into one rAF; updates prefer `transform` over layout-affecting
attributes.

### 4.6 Anchor system
Any scene node can publish named anchors: `heart.leftAtrium.centroid`,
`lens.opticalCentre`, `nephron.glomerulus.inlet`. Anchors are live — they move with the
part. The annotation engine, labels, probes, and hotspots all bind to anchors rather than to
coordinates. **This is the mechanism that makes arrows independent of simulation logic**,
and it is what allows a T3 annotated figure to be promoted to a T1 simulation later without
redrawing anything.

### 4.7 Timeline & probes
- **Timeline**: named, scrubbable, steppable sequences. Play/pause/step/scrub for
  *everything*, including biological processes. "Story mode" is a timeline plus an
  annotation track, authored as data.
- **Probes**: declarative readers over engine state → numeric readouts, live plots, data
  tables. A V–I graph, a pH meter, and an energy pyramid are all the same primitive.

---

## 5. Layer 3 — the four engines

### 5.1 Physics engine

| Subsystem | Responsibility | Serves |
|---|---|---|
| `optics` | Ray, surface (planar/spherical/prism/lens), tracer with reflection, Snell refraction, TIR, and wavelength-dependent dispersion (Cauchy) | Ch 9, Ch 10 — 26 sims |
| `particles` | The generalised particle system (below) | All four subjects |
| `fields` | Scalar/vector field sampling + streamline integration + probe placement | Ch 12 field lines, atmospheric refraction, plant tropism gradients |
| `circuits` | Modified nodal analysis solver: sources, resistors, switches, meters, arbitrary topology | Ch 11, Ch 12, Ch 3 conductivity, electrolysis |
| `mechanics` | Forces, semi-implicit Euler / RK4, constraints, simple collisions, rotation | Motor, generator, malleability, muscle |
| `waves` | Wavelength → RGB, spectra, scattering intensity ∝ λ⁻⁴ | Dispersion, rainbow, sky colour, Tyndall, UV/ozone |

**The generalised particle subsystem** is the highest-reuse component in the project. One
implementation, configured by data, never subclassed:

```ts
type ParticleType = {
  render: { shape, radius, fill, opacity, trail?, glow? }
  physical: { mass, drag, buoyancy, charge?, radiusCollision? }
  behaviours: Behaviour[]   // composed, ordered, deterministic
  lifecycle: { spawn, lifetime?, fadeIn?, fadeOut? }
}
```

Behaviours compose: `Gravity · Buoyancy · Brownian(seeded) · FlowField · PathFollow ·
Attract · Repel · Confine(vessel) · Emit · Absorb · Collide · Transform(on-condition)`.

The same system, differently configured, renders: gas molecules, effervescence bubbles,
precipitate grains, electrons drifting in a conductor, iron filings, red blood cells,
oxygen/CO₂ in alveoli, water in xylem, neurotransmitters in a synapse, sperm cells, pollen,
smoke in a Tyndall beam, and energy tokens in a trophic pyramid. **Roughly 45 of the 149
simulations depend on it.** Build it well, once, early, with a Canvas fallback path from the
start.

### 5.2 Chemistry engine

Chemistry is 53 of 111 activities, so the design goal is that **a new reaction is data, not
code**.

- **`Substance`** — formula, state, density, solubility, molar mass, acid/base strength,
  phase-change temperatures, and **`labColour` in CIELAB**. Colour mixing must happen in a
  perceptual space; naive RGB averaging makes CuSO₄ + water look grey and wrong.
- **`Vessel`** — volume, contents, temperature, headspace gas, turbidity, precipitate load.
  Computes its own appearance: fill height, colour, opacity, meniscus, layering.
- **`ReactionRegistry`** — declarative rules:
  ```ts
  { reactants: ['Pb(NO3)2'], conditions: ['heat'],
    products:  ['PbO', 'NO2', 'O2'],
    effects: [ gasEvolved('NO2', colour: 'brown'), colourChange('white','yellow'),
               tempDelta(-x), crackling() ] }
  ```
  **Effects are declarative and the renderer maps them to visuals** — `gasEvolved` becomes a
  particle emitter, `precipitate` becomes a settling particle type plus vessel turbidity,
  `flame` becomes a shader-ish gradient. Adding the ~60 NCERT reactions becomes data entry
  reviewable by a chemistry teacher who does not read TypeScript.
- **`Balancer`** — Gaussian elimination over the element-count matrix. Powers the Ch 1
  balancing tool *and* runs at build time as a test over every reaction in the registry, so
  an unbalanced equation cannot ship.
- **`pH`** — strong/weak acid–base equilibria, dilution, titration curves, indicator colour
  maps (litmus, methyl orange, phenolphthalein, universal).
- **`molecular`** — atoms, bonds, lone pairs, 2D layout, electron-dot rendering, isomer
  enumeration, homologous series generation, functional-group detection, IUPAC naming.
  Serves all 13 of Ch 4 plus ionic bonding in Ch 3.

### 5.3 Biology engine

- **`anatomy`** — registry of parameterised organ/organism parts: named layers, cutaway and
  exploded states, per-part highlight/isolate/dim, and published anchors. Backed by the SVG
  asset pipeline (§8).
- **`processGraph`** — compartments and flows, stepped as a small deterministic ODE system.
  This one abstraction models blood O₂/CO₂, glucose and ATP, water potential and
  transpiration pull, glomerular filtration and reabsorption, digestive enzyme action,
  hormone feedback loops, and heat in a filament. **It is the biology engine's `particles`
  — the piece with outsized reuse.**
- **`rhythm`** — phase-based cyclic drivers (heartbeat, breathing, peristalsis, menstrual
  cycle). Renderers *sample* the phase rather than running their own tweens, which is what
  keeps the animation and the numeric readouts from drifting apart.
- **`cell`** — division and morphing: binary and multiple fission, budding, cleavage,
  gamete formation, membrane deformation via spline blobs (Amoeba pseudopodia).
- **`genetics`** — alleles, genotype→phenotype maps, Punnett generation, seeded cross
  sampling, population statistics. Small engine, five simulations, near-zero risk.
- **`ecology`** — trophic graph, 10% energy transfer, biomagnification propagation, food-web
  perturbation.
- **`growth`** — spline/L-system growth for pollen tubes, germination, root and shoot
  tropism bending, sporangia.

### 5.4 Annotation engine (`engine-annotate`)

Deliberately the most isolated package: **input is anchors + an annotation spec, output is
SVG. It imports no engine and no simulation.**

- **Paths** — straight, elbow, arc, quadratic/cubic bezier, along-path, circular flow,
  double-headed, dimension line, curly brace, bracket.
- **Markers** — arrowheads (open/closed/barbed), chevrons, animated dash flow via
  `stroke-dashoffset`, particles travelling along a path.
- **Labels** — leader lines, callout pills, badges, numbered step markers, with
  **force-based auto-layout and collision avoidance** so labels never overlap the diagram or
  each other, and auto-flip to the side with free space.
- **Anchor binding** — subscribes to live anchors, so an arrow pointing at the left ventricle
  keeps pointing at it while the heart beats. No simulation code is aware the arrow exists.
- **Overlay tracks** — time-sequenced annotation steps bound to the kernel timeline: step 1
  highlights the stigma, step 2 draws the pollen tube arrow, step 3 labels the ovule.
  Pedagogy is authored as data, entirely outside simulation code.

---

## 6. Layer 4 — reusable compositions

The bridge between engines and content. Each serves many simulations; each is built once.

| Composition | Serves | Built on |
|---|---|---|
| **Optical bench** | 20 sims (Ch 9, 10) | `optics`, `annotate`, params |
| **Lab bench / apparatus kit** — test tube, beaker, burner, tripod, delivery tube, trough, electrodes, watch glass, dropper, spatula | ~40 chemistry activities | `chemistry`, `particles`, `anatomy`-style parts |
| **Circuit canvas** — place, wire, snap, probe | Ch 11, 12, plus Ch 3 conductivity and electrolysis | `circuits`, `annotate` |
| **Anatomy viewer** — zoom/pan, layer toggles, isolate, hotspot quiz | all ~30 biology diagram sims | `anatomy`, `annotate` |
| **Plot / graph** | V–I, titration, hormone cycles, energy pyramid, growth curves | probes |
| **Compare view** — side-by-side or A/B wipe slider | myopic vs corrected, aerobic vs anaerobic, soap vs detergent, kidney vs dialysis | any |
| **Measurement tools** — ruler, protractor, thermometer, ammeter, voltmeter, pH strip | everywhere | probes |
| **Timeline scrubber + step narration** | everything | kernel timeline |
| **Preset / challenge shell** | everything | params |

---

## 7. Simulation clusters

Grouping by *shared machinery*, which is how work should actually be sequenced — not by
subject.

| Cluster | Chapters | Sims | Primary engines | Notes |
|---|---|---|---|---|
| **A · Ray optics** | 9, 10 | 20 | `optics` + `annotate` | Highest reuse-per-sim ratio in the project. Build first. |
| **B · Colour & atmosphere** | 10 | 6 | `waves` + `optics` + `particles` | Depends on A |
| **C · Circuits & fields** | 11, 12 | 20 | `circuits` + `fields` + `particles` + `mechanics` | Self-contained, highly testable |
| **D · Wet lab reactions** | 1, 2, 3 | 38 | `chemistry` + `particles` + lab bench | Largest cluster; data-driven |
| **E · Molecular structure** | 4 | 13 | `molecular` + `annotate` | Shares almost nothing with D — separate track |
| **F · Human physiology** | 5, 6 | 16 | `anatomy` + `processGraph` + `rhythm` + `particles` | Most art-asset-heavy |
| **G · Plant systems** | 5, 6 | 10 | `growth` + `processGraph` + `particles` | Reuses F's machinery |
| **H · Cells & reproduction** | 5, 7 | 14 | `cell` + `growth` | |
| **I · Genetics** | 8 | 5 | `genetics` | Smallest, cheapest, fully deterministic |
| **J · Ecology** | 13 | 7 | `ecology` + `annotate` | Mostly graph rendering |

### Engine dependency matrix

| Cluster | optics | particles | fields | circuits | mechanics | waves | chemistry | biology | annotate |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| A Ray optics | ● | | | | | ○ | | | ● |
| B Colour/atmos | ● | ● | ○ | | | ● | | | ● |
| C Circuits/fields | | ● | ● | ● | ● | | | | ● |
| D Wet lab | | ● | | ○ | | | ● | | ● |
| E Molecular | | ○ | | | | | ● | | ● |
| F Physiology | ○ | ● | | | ○ | | ○ | ● | ● |
| G Plants | | ● | ○ | | | ○ | | ● | ● |
| H Cells/repro | | ● | | | | | | ● | ● |
| I Genetics | | | | | | | | ● | ● |
| J Ecology | | ● | | | | ○ | | ● | ● |

● required · ○ occasional

Two things fall out of this matrix. **`particles` and `annotate` are required by every
cluster** — they are the true critical path and must be excellent before anything scales.
And **A and C are the cheapest clusters to build first**: mathematically closed, verifiable
against formulas, no art dependency, and they force the kernel to prove its determinism
claims early.

---

## 8. Design system

### Palette
Blue and yellow, with one hard rule: **brand colour and scientific colour are separate token
families and must never collide.**

```css
--brand-*   /* UI chrome, structure, navigation, primary actions        */
--accent-*  /* yellow: highlight, energy, attention, active state       */
--sci-*     /* real substance colours: CuSO4 blue, KMnO4 purple,
               Br2 red-brown, oxygenated vs deoxygenated blood          */
```

If brand blue is allowed to tint a copper sulphate solution, the application is teaching
something false. The scientific channel wins inside the simulation viewport, always.

Two accessibility constraints that will bite if ignored:
- **Yellow on white fails WCAG contrast.** Yellow is an accent on dark surfaces or paired
  with dark text — never small yellow text on light backgrounds.
- **Blue/yellow is the worst possible pair for tritanopia.** Never encode data meaning by
  blue-vs-yellow alone; always add shape, pattern, or label. This matters for field-line
  polarity, charge sign, and trophic levels specifically.

### Typography and layout
One sans (Inter or Geist) plus one mono for values and units. **Tabular numerals on every
live readout** — proportional digits make numbers jitter as they update, which reads as
sloppiness in a science tool. 4px spacing base. Container queries so a simulation panel is
laid out by its own width, not the viewport's, which is what makes the same simulation work
embedded in a lesson, full-screen, and on a projector.

### Motion
Durations 150 / 250 / 400 ms, ease-out on entry. Every animation answers "what does this
teach?" — decorative motion is rejected in review.

**`prefers-reduced-motion` needs a science-specific interpretation:** it must suppress
decorative UI motion (page transitions, hover flourishes, ambient drift) while *preserving
the simulation itself*, because the simulation is the content, not decoration. Additionally
offer per-simulation speed control and a step-frame button so the same understanding is
reachable without continuous motion at all.

---

## 9. Performance, determinism, and correctness

### Budgets (enforced in CI, not aspirational)
- **60 fps** on a mid-range Android device — the realistic target hardware, not a MacBook.
- **≤ 1500 live SVG nodes** per scene. Past that, the layer flips to Canvas via
  `renderHint`. Particle layers start on Canvas.
- **< 300 KB** initial JS; every simulation lazy-loaded as its own chunk.
- Simulation step budget **< 4 ms** at 120 Hz.

### Techniques
Object pooling and `Float32Array` for particles. All DOM writes batched in one rAF, never
from `step()`. `transform` over `x`/`cx`/`d` where possible. Memoised ray traces and cached
static path geometry keyed on the parameter vector. Web Workers for heavy solvers (large
nodal analysis, field-line integration) — but the determinism contract must not depend on
worker scheduling, so workers compute and return, never own authoritative state.

### Testing
- **Golden-state tests** — run N steps from a fixed seed, hash the state, snapshot it. One
  cheap test per simulation catches nearly every regression the platform can suffer.
- **Physics property tests** — assert the *laws*, not recorded outputs: mirror and lens
  formulas hold across randomised valid configurations; angle of incidence equals angle of
  reflection; Kirchhoff's laws hold on randomly generated circuit topologies; mass and
  charge balance across every registry reaction; compartment totals are conserved in
  `processGraph`.
- **Build-time validation** — every reaction balances; every `sci-*` colour has a cited
  source; every simulation manifest names the NCERT figure/activity it derives from.
- **Render-smoke tests** (added during Phase 0) — Vitest + jsdom + Testing Library, mounting
  each sim's real React view end-to-end and asserting it renders without throwing, plus one
  interaction per sim (drag a param, click an action button). This is what stood in for
  manual browser testing while building in an environment with no interactive browser
  available — it catches hook-order bugs, missing providers, and broken imports that
  type-checking alone doesn't, but it is **not** a substitute for an actual visual check on
  a real device before a cluster ships; do that once a browser is available.
- **Visual regression** — Playwright SVG snapshots at fixed seeds and fixed timeline
  positions. Not yet implemented — scheduled for Phase 1, once Cluster A has enough
  simulations for snapshot coverage to be worth the CI time.

### Scientific accuracy process
Each simulation manifest carries `ncertRef: 'Fig 9.7 / Activity 9.5'` and an
`accuracyReview` field. Sign conventions (New Cartesian) are implemented **once in the
optics subsystem** and never re-derived per simulation — per-simulation sign handling is the
single most likely source of embarrassing physics errors. Budget a review pass by a
practising teacher per cluster, before that cluster's content is considered done.

---

## 10. Roadmap

### Phase 0 — Foundation and proof (3–4 weeks)
Monorepo, tokens, design system primitives, `core-math` with seeded PRNG, and the full
kernel: loop, world, scene graph → SVG/Canvas reconciler, parameter system, timeline,
anchors, probes. Annotation engine v1 (straight/curved arrows, labels, leader lines,
auto-layout, timeline tracks).

**Then two pilot simulations from different subjects** — P-02 (concave mirror ray diagram)
and C-09 (double displacement precipitate). Two, not one, deliberately: a single pilot will
happily let you build a kernel that only suits physics. The pilots exist to break the
abstractions before content depends on them.

*Exit criteria:* both pilots run at 60 fps on a mid-range Android; identical seeds produce
identical hashes across two machines; neither pilot contains hand-written SVG or a
hand-built control.

#### Phase 0 status: built

Monorepo (pnpm workspaces, TS project references, Vite, Vitest, ESLint with the
determinism lint rule), `core-math`, the full kernel (loop, params, scene graph with
SVG+Canvas reconciliation, anchors, timeline, probes, `SimulationEngine` base class,
`useSimulationLoop`/`SceneStage` React adapter), `engine-annotate` v1, `ui` tokens +
param-driven controls, `engine-physics` (optics: mirror/lens formulas, principal-ray
construction, New Cartesian sign convention in one place; the generalised particle
subsystem with composable behaviours), and `engine-chemistry` (formula parser, the
element-count balancer, `Vessel`, a small seeded `ReactionRegistry`). Both pilots —
P-02 (concave/convex mirror ray diagram) and C-09 (double-displacement precipitate) —
are implemented and wired into a routed `apps/web` shell.

**Exit criteria met:** neither pilot hand-writes SVG or a control — every visual is a
`SceneNode` emitted by engine code and reconciled by the kernel; every control comes from
`ParamControls` reading a `ParamController`. 102 Vitest tests pass, including physics
property tests (mirror/lens formulas hold across ~300 randomised configurations each,
verified against NCERT worked examples), a chemistry build-time gate (every registry
reaction balances, checked via the same null-space solver used by the C-01 balancer
tool), particle-system determinism (bit-identical trajectories for a fixed seed), and
jsdom render-smoke tests mounting both pilots end-to-end. Full repo typechecks
(`tsc --build`) and lints clean; the production build succeeds.

**Not yet done, and deliberately deferred rather than rushed:** the "60fps on a
mid-range Android" and "identical hashes across two machines" exit criteria are
architecturally satisfied (fixed-step loop, seeded PRNG, no wall-clock reads in
`step()`) but unverified on real hardware — no device lab access from this build
environment. Playwright visual regression, the `fields`/`circuits`/`mechanics`/`waves`
physics subsystems, `molecular`/`pH` chemistry subsystems, all of `engine-biology`, and
the reusable `compositions` package (optical-bench, lab-bench) are Phase 1+ work — see
§7 for why P-02 and C-09 were built as sim-owned scene code rather than against a
generic optical-bench/lab-bench composition: extracting a composition from a single
example risks guessing the abstraction wrong, and the roadmap already schedules that
extraction once Cluster A/D have enough sibling simulations to generalise from
honestly.

### Phase 1 — Physics engine core + Cluster A (5–6 weeks)
`optics` complete, `particles` v1 with Canvas fallback, optical bench composition. All 20
ray-optics simulations (Ch 9 + the eye/lens/prism half of Ch 10). Measure time-to-add-a-simulation
from here on — it should fall sharply across the cluster.

*Why first:* closed-form, verifiable against formulas, no art dependency, and it proves the
determinism and annotation claims on real content.

### Phase 2 — Cluster C: circuits & fields (5–6 weeks)
`circuits` (nodal analysis), `fields` (streamline integration), `mechanics`. Circuit canvas
composition. 20 simulations across Ch 11 and 12. Real solving means students can build
circuits the textbook never shows and get correct answers — a genuine advantage over every
scripted competitor.

### Phase 3 — Chemistry engine + Cluster D (7–8 weeks)
Substances, vessels, reaction registry, pH, balancer, lab bench composition. 38 simulations
across Ch 1–3. Largest single block, and the payoff for a data-driven registry lands here:
the first ten reactions are slow, the next thirty should be fast. If they are not, stop and
fix the registry rather than pushing through.

### Phase 4 — Cluster E + Cluster B (4 weeks)
`molecular` (13 Ch 4 simulations) and `waves` (6 colour/atmosphere simulations) — 19 total.
Two small independent tracks, parallelisable across two people.

### Phase 5 — Biology engine + Cluster F (7–8 weeks)
SVG asset pipeline hardened first — this cluster is art-bound, and the pipeline is the
bottleneck. `anatomy`, `processGraph`, `rhythm`. 16 simulations across Ch 5 and 6. Deliberately
late so it inherits a mature annotation engine, which is what these diagrams lean on hardest.

### Phase 6 — Clusters G, H, I (5 weeks)
`growth`, `cell`, `genetics`. 29 simulations across Ch 5, 6, 7, 8. Genetics is the cheapest
cluster in the project — good work for a newer contributor.

### Phase 7 — Cluster J + platform completion (4 weeks)
`ecology`, 7 Ch 13 simulations. Then: assessment layer, teacher mode, offline/PWA,
accessibility audit, localisation extraction, authoring tool polish.

**Total ≈ 10 months for the full 149 at this staffing.** See §11 for why you should not
attempt that.

### Sequencing rules
1. No cluster starts before the engine subsystems it needs are feature-complete and tested.
2. `particles` and `annotate` are on the critical path for everything — they get the best
   engineer and the earliest hardening.
3. Every phase ships something usable. No phase is pure infrastructure except Phase 0, and
   even that ends with two working simulations.
4. After each phase, re-measure time-to-add-a-simulation and fix the abstraction before
   adding more content on top of it.

---

## 11. Suggestions

Things not asked for, that I think this project needs.

### 11.1 Cut the scope before you start, not in month seven
149 simulations at the ideal tier is ~425 engineer-days of simulation work on top of ~5
months of platform. The strong recommendation: **define a "v1 core" of 45–55 simulations**
covering every chapter's highest-value concepts, ship those at full quality, and let the
platform's low marginal cost fill in the rest over time. A polished 50 beats a rushed 149 —
and the platform architecture is precisely what makes finishing the tail cheap later. Pick
the v1 list with a teacher, using "what do students actually get wrong" as the criterion,
not "what has a figure in the book."

### 11.2 The authoring tool is a deliverable, not a nice-to-have
Budget it into Phase 3. A small internal app for placing anchors on SVGs, authoring reaction
entries, sequencing annotation tracks, and capturing presets is what lets non-engineers —
teachers, interns, your future self — add content. Without it, every one of 149 simulations
routes through an engineer, and the platform's scalability claim is theoretical.

### 11.3 SVG asset pipeline, with an enforced naming convention
`tools/svg-pipeline` should take Figma/Illustrator exports and emit typed React components
with extracted layers and anchors. Enforce id conventions (`part--left-ventricle`,
`anchor--aorta-inlet`, `layer--cutaway`) with a lint step that fails the build. Retrofitting
naming across 30 anatomical illustrations is miserable; enforcing it from asset one is free.

### 11.4 Copyright — address this now
NCERT textbook content is copyrighted. Do not trace textbook figures, and do not paste
chapter prose into the app. Build every diagram originally from the underlying science, and
reference NCERT only as *alignment* metadata ("covers Activity 5.2"), which is factual and
fine. Worth a decision now if this will ever be public or commercial, because it constrains
how the art is produced from the first illustration onward.

### 11.5 Design for the actual device and network
The realistic user is on a mid-range Android phone with intermittent connectivity, in a
classroom or at home. That implies: PWA with offline simulation caching, the <300 KB initial
budget treated as a hard gate, touch-first controls (sliders sized for thumbs, no hover-only
affordances), and a data-light mode. Test on a real ₹10–15k device, not on Chrome DevTools
throttling. This should shape the architecture now, not be retrofitted as "mobile support."

### 11.6 The assessment layer is nearly free — take it
Because parameters are typed and simulations are deterministic and seeded, you can
auto-generate **predict-then-observe** questions: freeze a simulation, ask the student to
predict the outcome, then run it and compare. This is the single highest-value pedagogical
feature available, it costs a fraction of a new engine, and it is the thing that turns a
beautiful demo into something schools will pay for. Design the parameter system with this in
mind (§4.4) even if you build it in Phase 7.

### 11.7 Accessibility is a requirement in an education product
Keyboard control of every parameter, ARIA live regions on readouts, and — the interesting
one — **auto-generated text descriptions of simulation state** ("Concave mirror, object at
30 cm beyond centre of curvature; image is real, inverted, diminished, at 18.7 cm"). The
parameter and probe systems already hold everything needed to generate that sentence. A
blind student can then use the same simulation as everyone else. Also: colour-blind-safe
encodings (§8), captions on any narration, and a text alternative for every T3 figure.

### 11.8 Teacher mode as a first-class feature
Projector view (large type, high-contrast, controls hidden or on a second screen), locked
parameters, a saved presentation sequence, and a "reset to preset" button. Teachers are the
distribution channel for this product; a mode built for the front of a classroom is a
meaningful adoption lever and costs little given the params/timeline systems.

### 11.9 Plan for Hindi from day one
NCERT publishes a Hindi edition and it is a large fraction of the audience. Externalise all
strings behind an i18n layer from Phase 0 even if you never translate — retrofitting i18n
across 149 simulations plus lesson content is a multi-week tax. Note that scientific term
handling in Hindi science education is usually transliteration plus the English term, so
plan for bilingual labels in the diagrams, which affects annotation label layout.

### 11.10 Student data and telemetry
If any usage data is collected, this is minors' data in an education context. Decide the
posture explicitly: anonymous aggregate analytics only, no third-party trackers, consent
before any per-student progress storage. Cheap to get right at the start, legally and
reputationally expensive to fix later.

### 11.11 Two things to reconsider in the brief
- **"SVG whenever possible" needs the Canvas escape hatch designed in, not bolted on.** A
  Tyndall beam or a 3000-molecule gas simply cannot be 3000 SVG nodes at 60 fps on a phone.
  The `renderHint` layer mechanism (§4.5) resolves this cleanly *if* it exists from Phase 0
  — it is painful to add once simulations assume SVG nodes.
- **"Deterministic behaviour" and "biology" are in mild tension.** Biological processes look
  wrong when they are perfectly regular — identical heartbeats, evenly spaced blood cells.
  The resolution is *seeded* variation, not no variation: the jitter is real and organic to
  the eye, and bit-reproducible across runs. Worth stating explicitly so nobody
  "fixes" biological randomness by removing it.

### 11.12 Name the product
`afbbslabmanual` is a working directory, not a product name. Worth settling early — it ends
up in the package namespace, the PWA manifest, the URL structure, and the design system
prefix, and renaming after Phase 3 touches everything.
