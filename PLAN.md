# Interactive Science Platform — Development Plan

CBSE / NCERT Class 10 Science (Physics, Chemistry, Biology) — a school project, built as a
template-driven simulation platform so most of the syllabus can be covered without writing
a new program per topic.

**Companion document:** [docs/SIMULATION-INVENTORY.md](docs/SIMULATION-INVENTORY.md) — the
full 149-item simulation inventory, per chapter, with tier, engine, and **template**
assignment.

---

## 0. Project scope and success criteria (read this first)

**This is a Class 10 CBSE Science school project, demonstrated on classroom smart boards —
not a commercial EdTech product.** A handful of active sessions at a time (a teacher's
laptop driving a smart board), not thousands of concurrent users. This section overrides
anything below it that assumes otherwise; §11 records exactly what changed and why.

**Success criteria:**

> A teacher can open the app, select Class 10 Science → chapter → simulation, adjust a few
> controls, demonstrate the concept on a smart board, and read the explanation.

**Priorities, in order:**

1. **Breadth over perfection** — visible coverage of the syllabus beats a handful of
   flawless simulations.
2. **Working simulations over enterprise architecture** — the architecture exists to serve
   #1, not the other way round.
3. **Reuse engines aggressively** — a new simulation should default to being a data entry
   against an existing template, not a new program.
4. **Classroom-understandable and impressive** — clear at a glance from the back of a room,
   on a shared screen, not primarily for solo/mobile use.
5. **Maximise visible NCERT Class 10 coverage** — the inventory's 149 items are the map;
   the goal is to light up as much of that map as templates make cheap to reach.

**Explicitly out of scope** — not "later," genuinely not needed at this scale: user
accounts/authentication, analytics/telemetry, cloud infrastructure or multi-tenant hosting,
enterprise accessibility compliance (WCAG audit-grade — good defaults are still free and
kept, see §8), pixel-perfect mobile optimisation, a production-grade non-engineer authoring
tool, months of QA, and any notion of commercial/SaaS deployment. If a decision below would
only pay for itself at that scale, it has been cut or downgraded to "cheap default, not a
project."

**149 is not 149 programs.** Most inventory entries differ from a sibling only in
reactants/products/colours (chemistry), object/mirror/lens type (physics optics), or which
organ/process is being shown (biology) — i.e. they are **configuration**, not new behaviour.
§6 below defines the templates that make this literal: adding a simulation should default to
writing a data entry, and custom TypeScript should be the exception that needs justifying.

---

## 1. Source material

Read directly from the NCERT Class 10 Science textbook (rationalised edition, "Reprint
2026-27"), files `jesc101`–`jesc113`. Mathematics PDFs excluded as instructed.

- **13 chapters, 111 numbered Activities**
- Chemistry: Ch 1–4 · Biology: Ch 5–8, 13 · Physics: Ch 9–12
- Ch 8 is **Heredity only**. The rationalised edition removed Evolution, Periodic
  Classification of Elements, Sources of Energy, and Management of Natural Resources.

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

Chemistry carries 53 of the 111 activities — nearly half, and it is also the subject where
the "reaction is a data entry" template pays off hardest (§6.2). Expect Chemistry's
simulation *count* to be the largest, and its *engineering effort* to be disproportionately
small once the reaction/vessel template exists.

---

## 2. The core insight this architecture is built on

The stated goal is "new simulations by combining existing engine capabilities rather than
rewriting functionality." That goal is won or lost **below** the four engines, not inside
them. Four engines alone still leave every simulation hand-wiring its own render loop,
control panel, DOM output, and timeline — which is where per-simulation code actually
accumulates.

So the architecture is five layers, and for a school-MVP the **template layer is the one
that matters most**, because it is the one that turns "add a simulation" into "add a JSON
entry":

```
┌──────────────────────────────────────────────────────────┐
│  5  Catalog        chapter → sim list, explanations,     │
│                    presets (data)                        │
├──────────────────────────────────────────────────────────┤
│  4  Templates       ray-optics bench · reaction/vessel   │
│     (compositions)  · circuit board · field viewer ·     │
│                      anatomy viewer · process timeline   │
├──────────────────────────────────────────────────────────┤
│  3  Engines         physics · chemistry · biology · annotate│
├──────────────────────────────────────────────────────────┤
│  2  Kernel         loop · PRNG · scene graph · params ·   │
│                    timeline · anchors · probes            │
├──────────────────────────────────────────────────────────┤
│  1  Foundation     tokens · primitives · math · testing   │
└──────────────────────────────────────────────────────────┘
```

**When adding a simulation, ask in this order:**

1. **Can an existing template represent this as configuration?** (a new mirror position, a
   new reaction, a new organ label set). If yes — write the data entry, done in under an
   hour, no PR review of new rendering code needed.
2. **Does it need a new *template*, reusable by several catalog entries** (e.g. nothing yet
   draws a circuit — build the circuit template once, then every Ch 11/12 sim is a config
   against it)? Build the template, not a one-off simulation.
3. **Only write bespoke, single-purpose TypeScript when the concept genuinely needs new
   behaviour** no existing template's configuration surface can express (this should be
   rare — reserved for the ~20 showcase simulations, see §7).

If a simulation needs a hand-written `<path>` or a bespoke control, the layer below it has a
gap — fix the template, don't special-case the simulation.

---

## 3. Stack

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript, `strict` | Cheap to keep, catches real bugs, no reason to drop it |
| UI | React 19 + Vite | Ecosystem, and React is kept *out* of the simulation loop |
| Rendering | SVG primary, Canvas 2D for dense particle layers | SVG for resolution independence and per-part control; Canvas only where node count breaks it. **Both** backends must draw `particle-layer` nodes — `SvgSceneRenderer` originally drew none, so every particle in the project was invisible while every simulation test passed, because those tests assert against `getScene()` data rather than rendered output |
| Simulation state | Plain TS classes, **outside React** | React re-render per frame is the #1 way this gets slow, and it was already built this way in Phase 0 — keep it, it isn't extra cost |
| Live readouts | `useLiveReadouts()` re-renders panels at 10 Hz | Keeping React out of the 60 Hz loop also froze every probe readout and state caption until an unrelated re-render. One low-rate ticker is the seam: numbers changing faster than ~10 Hz are unreadable anyway, and the per-frame work stays outside React |
| Styling | Hand-written CSS per component, against the `tokens.css` custom-property system | See Phase 0 §3.1 note (unchanged) |
| Monorepo | pnpm workspaces | Enforces engine boundaries via package deps; already set up |
| Testing | Vitest (determinism + a handful of physics/chemistry property tests), jsdom render-smoke per showcase sim | Keep what's cheap (§9); drop what isn't (no Playwright visual regression, no device lab) |

**Do not adopt a general physics library** (matter.js, planck, rapier). Nothing here changed
— ray tracing, nodal circuit analysis, and simple compartment flows are still small enough
to hand-write deterministically, and a rigid-body engine would be the wrong tool regardless
of project scale.

### Package map (unchanged from Phase 0 — keep it)

```
packages/
  core-math/        vec2, matrix, solvers, seeded PRNG, colour (CIELAB)
  kernel/           loop, world, scene graph, SVG/Canvas reconciler, params,
                    timeline, anchors, probes
  engine-physics/   optics · particles · fields · circuits · mechanics · waves
  engine-chemistry/ substances · vessels · reactions · balancer
  engine-biology/   anatomy · processGraph · rhythm · cell · genetics · ecology · growth
  engine-annotate/  arrows · labels · callouts · overlay tracks · auto-layout
  ui/               design system, controls, plots, layout, ExplanationPanel
  compositions/     ← THE TEMPLATES (§6): ray-optics bench, reaction/vessel bench,
                      circuit board, field viewer, anatomy viewer, process timeline
  sims/             one folder per CATALOG entry — mostly config, a manifest, and an
                    explanation; only ~20 "showcase" entries have real custom code
  content/          chapter/sim catalog (the Subject → Chapter → Simulation tree)
apps/
  web/              routing, shell, catalog navigation, classroom/smart-board mode
```

Nothing is deleted from the Phase 0 foundation. `tools/svg-pipeline` and `apps/authoring`
from the original plan are **dropped** (§11) — not enough simulations need bespoke art or a
non-engineer authoring flow to justify building them for this scope.

Dependency rule (unchanged): engines depend on `kernel`/`core-math` only, never on each
other or on `sims`. `engine-annotate` depends on nothing but `kernel`/`core-math`.

---

## 4. Layer 2 — the Kernel (built in Phase 0, unchanged)

The kernel is already built and is intentionally **not being descoped** — determinism, the
scene graph, and the parameter system cost nothing extra to keep and are what make the
template layer (§6) possible at all. Full detail lives in the Phase 0 implementation and
code comments; summary:

- **Fixed-step loop** (120Hz sim / 60Hz render) — `step(dt)` always gets the same `dt`.
- **Determinism contract** — seeded PRNG only, no wall-clock reads in `step()`. This isn't
  about reproducing bugs across a large user base; it's what makes "the same demo looks the
  same every time a teacher runs it" free.
- **World/ECS-lite** — used lightly; most catalog entries won't need it.
- **Parameter system** — `defineParams()` → free control panel, no simulation hand-builds a
  slider. This is the single highest-leverage piece of the kernel for a config-driven
  catalog: a template's "configuration surface" *is* its param schema plus its manifest.
- **Scene graph → SVG/Canvas renderer**, **anchors**, **timeline & probes** — unchanged.

---

## 5. Layer 3 — the engines: Class 10 scope, not research-grade

Same four engines as before, but the mandate is now explicit: **each engine only needs to
correctly demonstrate Class 10 concepts**, not be a physically exhaustive simulator.
Building past what NCERT asks for is wasted effort here — it's not free at any scope, and at
this scope it competes directly with breadth (§0 priority 1).

### 5.1 Physics engine

| Subsystem | Class 10 scope | Serves |
|---|---|---|
| `optics` | Mirror formula, lens formula, principal-ray construction, New Cartesian sign convention. Snell's law + critical angle for the slab/prism sims. **Not**: dispersion-accurate spectra, aberrations, polarisation. | Ch 9, 10 |
| `particles` | Gravity/drag/brownian/settle/confine, composed per config (already built, Phase 0). This is the cheapest-to-reuse piece in the project — keep leaning on it for bubbles, gas, precipitate, filings, blood cells. | All subjects |
| `fields` | Bar magnet / straight wire / loop / solenoid field-line rendering, a compass-needle probe. **Not**: a general PDE field solver. | Ch 12 |
| `circuits` | Series/parallel resistor networks solved by simple Kirchhoff arithmetic (not full nodal analysis — Class 10 circuits are simple enough that a direct series/parallel reducer is correct and much less code). | Ch 11, 12 |
| `mechanics` | Just enough for the DC motor/generator (force on a current-carrying rod, simple rotation). No general rigid-body solver. | Ch 12 |
| `waves` | Wavelength→RGB lookup table, scattering-intensity approximation for the rainbow/sky-colour sims. Table-driven, not physically derived. | Ch 10 |

### 5.2 Chemistry engine (unchanged design, reaffirmed scope)

Still: **a new reaction is a data entry, not code.** `Substance` (LAB colour, state,
solubility), `Vessel` (derives its own appearance), `ReactionRegistry` (declarative
reactants/products/effects), `Balancer` (also gates the registry at test time — keep this,
it's cheap and it's what stops a typo'd reaction from shipping). This is **not** a general
chemistry simulator: no equilibrium constants, no reaction kinetics, no `molecular`/`pH`
subsystems beyond what a Class 10 demonstration needs (a qualitative pH/indicator lookup,
not a titration-curve solver; a simple electron-dot/skeletal renderer for Ch 4, not a
general molecular graph layout engine).

### 5.3 Biology engine (unchanged design, reaffirmed scope)

`anatomy` (labelled parts + simple cutaway toggle), `processGraph` (small compartment
flows — heart, digestion, nephron), `rhythm` (phase-sampled cyclic animation — heartbeat,
breathing), `cell`, `genetics`, `ecology`, `growth`. Simplified SVG assets are fine — clarity
of the concept matters, anatomical photorealism does not. Reuse the **anatomy viewer** and
**process timeline** templates (§6.5–6.6) aggressively; almost every biology entry in the
inventory is one of those two shapes.

### 5.4 Annotation engine (unchanged, keep as-is)

Still the most isolated package, still anchors-in/SVG-out. No scope change — it's small,
already built, and every template leans on it for labels and flow arrows.

---

## 6. Layer 4 — Templates (the centrepiece of the MVP plan)

This is what changed most from the original plan. Previously, "compositions" were a Phase
1+ nice-to-have, extracted opportunistically once enough bespoke simulations existed to
generalise from. **For the MVP, templates are built first and deliberately, before most
individual catalog entries**, because a catalog entry's cost is supposed to be "write a
config object," and that's only true once its template exists.

Each template is a `SimulationEngine` subclass (or a small family of them) whose
constructor takes a typed config object, plus a matching React view. A catalog entry
(`packages/sims/src/<id>/`) is normally just: a config object, a `manifest.ts`, and an
`explanation.ts` (§6.7) — no scene-building code, no control panel code.

### 6.1 Ray-optics bench template

One simulation engine, configured by `{ elementKind: 'plane-mirror' | 'curved-mirror' |
'lens', curveType?: 'concave' | 'convex', focalLength range, object distance/height
ranges }`. This already exists in embryonic form as the P-02 pilot (`ConcaveMirrorSim`) —
**generalise it**, don't replace it: fold in `lensImage`/lens ray construction (already
built in `engine-physics/optics/lens.ts`, just not wired to a scene yet) and a plane-mirror
case (trivial: image = mirror of object, always virtual/erect/same-size, no ray-formula
solve needed). One template, driven by config, covers: P-01 (plane mirror), P-02/P-03
(concave/convex mirror — already true today), P-10/P-11 (convex/concave lens), P-04/P-12
(formula-only explorer variants — same engine, a plot instead of/alongside the ray diagram),
P-13 (free-build bench — same engine, no fixed element, multiple elements placed by the
teacher). That's 7 of the 46 physics inventory items from one template.

### 6.2 Reaction / vessel bench template

Generalises the C-09 pilot (`DoubleDisplacementSim`). Config: `{ reactionId, vesselKind:
'beaker' | 'test-tube', reagentParams }`. The template owns: vessel rendering (liquid fill,
turbidity, colour from `Vessel.appearance()`), the particle-layer precipitate/gas-bubble
visuals, the "mix"/"heat" action buttons, and probe readouts (mass formed, limiting
reagent). **Every new reaction is a `ReactionRegistry` entry plus one config object** — no
new rendering code. This one template, once built, is the single highest-leverage piece of
work in the whole MVP: it directly unlocks the ~38-entry Cluster D (Ch 1–3 wet-lab
reactions) as data.

**Reactions are animated, not instantaneous** (deviation from the original design, adopted
after review — a reaction that completes in one frame reads as a glitch on a smart board,
not as chemistry). `mix()` only *starts* the reaction; each step advances the vessel by a
slice of the extent the limiting reagent allows, over `reactionDurationS` (default 3 s,
per-entry override). Deliberately implemented in the chemistry, not as a view-layer colour
tween: because every visual is already derived from the vessel's live composition, a gradual
composition change produces a gradual colour change, a gradual clouding *and* a gradual
temperature rise for free — no per-reaction animation code, and nothing to author beyond the
reaction data. Precipitate grains likewise appear in proportion to product formed so far
rather than all at once, and gas bubbles emit continuously while the reaction runs.

Three supporting invariants this required:

- `Vessel.react()` is now **path-independent**: reacting in N slices lands on exactly the
  same composition *and temperature* as reacting in one shot (the `tempDelta` clamp is
  applied to cumulative extent, not per call). Covered by tests either side of the 1 mol
  clamp.
- Turbidity counts only insoluble substances the vessel's own reactions **produced**. A
  solid you added yourself (iron filings, a zinc strip) is a lump in the vessel, not a
  suspended cloud; counting it fogged the liquid grey from frame one and hid the colour
  change that is usually the point of the demo.
- The suspended cloud is drawn in the precipitate's own mixed colour rather than a hardcoded
  white — a copper deposit does not cloud a solution the way barium sulfate does.

A soluble product is a **separate effect** from a precipitate, because the difference is
the chemistry being taught. `precipitate` grains settle and stay, since barium sulfate is
insoluble. `dissolvingProduct` specks appear through the liquid, drift down a little and
dissolve, since the sodium chloride from a neutralisation never forms a solid at all —
their particles carry a lifetime and are never allowed to reach the floor, where
`settleFloor` would pin them and they would read as a settled solid. Rendering a soluble
salt as settling grains would teach the opposite of the distinction these two reactions
exist to draw. (`fadeOut`, added to the particle behaviour vocabulary for this, also stops
gas bubbles blinking out of existence at the end of their life.)

Two further changes were needed before a precipitate was actually *visible*:

- **The liquid clears as the precipitate settles.** Cloudiness is suspended solid, so the
  turbidity overlay is scaled by the fraction of grains still falling. `Vessel.appearance()`
  reports how cloudy the liquid would be with everything in suspension — a chemistry
  quantity — and the settling is a property of the particle system, which lives in the
  composition. This is also what makes the solid readable: the haze is drawn in the
  precipitate's own colour, so a white solid used to sit under a white fog.
- **Grain colour is separated in lightness from the liquid.** Barium sulfate really is white
  and really does form in a near-colourless solution, so drawing both at their true colours
  is accurate and completely unreadable. `ensureLightnessSeparation` (core-math) shifts L*
  only, leaving hue and chroma alone, so the solid still reads as white-ish — the same trade
  a textbook makes when it outlines a white precipitate in grey. Every grain is re-tinted
  each step rather than once at spawn, because the liquid's colour moves during the reaction
  and grains tinted against a stale colour end up in visibly different shades.

Two further changes were needed before a precipitate was actually *visible*:

- **The cloudiness clears as the solid settles.** `Vessel.appearance()` reports how cloudy
  the liquid would be with everything still in suspension — a chemistry quantity — and the
  template scales that by the fraction of grains still falling, which it knows from the
  particle system. A real vessel does exactly this, and it matters here because the haze is
  drawn in the precipitate's own colour: a white solid was sitting under a white fog.
- **Grain colour is separated in lightness from the liquid.** Barium sulfate really is white
  and really does form in a near-colourless solution, so drawing both at their true colours
  is accurate and completely unreadable. `ensureLightnessSeparation` (core-math) shifts only
  L*, keeping hue and chroma, which is the same trade a textbook makes when it outlines a
  white precipitate in grey. Grains are re-tinted each step so early and late ones do not
  band into different shades as the liquid colour moves.

Known limitation, not addressed: `Vessel` mixes dissolved colours by *ratio*, so reagent
amount alone does not deepen a single reagent's colour. Modelling concentration properly
needs a solvent volume the vessel does not track, and diluting everything against water
risks washing out exactly the colours a classroom needs to see.

### 6.3 Circuit board template — **built**

Config: a `Network` (the topology, as data) plus which values the teacher may move. Renders
a schematic (not a free-form wiring canvas — that's a "nice to have," not needed for a
scripted classroom demo) with live readouts solved by series/parallel reduction. Covers
Ohm's law, series/parallel/mixed resistor demos, the heating effect and the short-circuit
demo as config variations. **Built: P-27, P-28, P-31 – P-35 ship against it.**

The circuit is a **tree** of series/parallel groups, not a general netlist. Every Class 10
circuit reduces that way; a tree solves in one recursive pass with no matrix algebra; and
the reduction steps a tree makes explicit are exactly the steps a student is asked to
perform by hand. The cost is that a genuinely irreducible network (a Wheatstone bridge)
cannot be expressed — out of syllabus, and the escape hatch is a nodal solver behind the
same `solveCircuit()` signature rather than a change to how simulations describe circuits.

Two decisions worth recording:

- **Idealised instruments are real values, not special cases.** An open switch and an ideal
  voltmeter are both *infinite* resistance; an ammeter and a closed switch are both *zero*.
  Letting those flow through the arithmetic gives the physically right answer in both
  positions with no branching: an infinite branch in series stops the circuit, while the
  same branch in parallel contributes 0 to the conductance sum and is ignored.
- **Current is animated as moving charge carriers**, at a speed set by the *local* current.
  This is why series and parallel look different at a glance rather than only in the
  readouts: in series every carrier moves at one speed, while in parallel the low-resistance
  branch visibly outruns the high one. Wires are tagged by the network node whose current
  they carry, so this needs no per-simulation wiring.
- **Electrons and conventional current are both shown, moving in opposite directions**
  (default; switchable to either alone). Current was defined as the flow of positive charge
  before anyone knew electrons carry it in a metal, so the electrons drift from the negative
  terminal round to the positive one — against the current arrow (NCERT §11.1). Seeing the
  two streams pass each other makes that concrete in a way the sentence in the textbook does
  not. They are distinguished by **shape as well as colour** — round electrons, arrowhead
  current — because tokens.css forbids encoding meaning by hue alone inside a `--sci-*`
  context, and blue/yellow is the worst pair for tritanopia.

### 6.4 Field viewer template — **built**

Config: `{ source: 'bar-magnet' | 'straight-wire' | 'loop' | 'solenoid', current, turns,
showCompass }`. Renders field lines plus an optional compass probe. Covers the Ch 12
field-line demos, Oersted's experiment and the right-hand thumb rule.
**Built: P-37 – P-41 ship against it.**

**Deviation from the original text, adopted after review.** This section originally called
for "precomputed streamlines for each source type — table/formula-driven, not a general
solver".
What was built is a very small solver instead, because it turned out to be *less* code, not
more, and strictly better for teaching. Every Ch 12 source reduces to a handful of point
elements in the plane — a bar magnet is two poles, a straight conductor is one wire seen
end-on, a circular loop is two antiparallel wire crossings, a solenoid is 2N of them. So
there is one field function and one RK4 streamline tracer, and each "source type" is just a
function returning elements. Four hand-tabulated curve sets would have been more code and
more to get wrong.

The decisive advantage is that **the compass probe samples the same field the lines are
traced from**, so the needle can never disagree with the drawing. With lookup tables those
are two independent artefacts that have to be kept consistent by hand.

Three things this pass pinned down:

- **Screen-space handedness is load-bearing.** SVG's +y points *down*, so the textbook
  azimuthal formula — written for +y-up axes and then drawn straight into SVG — circulates
  the wrong way, which would teach the right-hand thumb rule backwards. The perpendicular is
  chosen for screen space and asserted directly in `fields.test.ts`, not left to a magnitude
  check.
- **Field lines are re-traced only when a field-defining parameter moves.** Tracing is by
  far the most expensive thing in the template; dragging the compass or advancing the marker
  animation changes no line, so doing it every tick at 120 Hz would be pure waste.
- **The compass needle eases towards the field direction** along the shortest arc rather
  than snapping. A real needle swings round and settles; one that teleports reads as a bug
  rather than as physics.

Units are omitted throughout (no μ₀/4π). Field lines and a compass needle both show
*direction*, and nothing in the syllabus asks for a magnitude in tesla, so carrying real
units would add unit-conversion bugs for no visible benefit — the strength readout is
explicitly labelled relative.

### 6.4 Field viewer template

New for the MVP. Config: `{ source: 'bar-magnet' | 'straight-wire' | 'loop' | 'solenoid',
currentDirection, showCompassProbe }`. Renders field lines (precomputed streamlines for each
source type — table/formula-driven, not a general solver) plus an optional draggable compass
probe. Covers the Ch 12 field-line demos and, combined with the circuit template for current
direction, Oersted's experiment and the right-hand thumb rule.

### 6.5 Anatomy viewer template — **built**

Config: `{ plate, view?, parts: [{ id, name, at, note, labelAt? }], walkOrder?, flows? }`. Renders a
prepared SVG plate (heart, nephron, brain, flower, leaf, digestive, respiratory, endocrine,
...) with the `engine-annotate` label auto-layout placing the leader lines. Most of the
biology "diagram" entries — as opposed to the handful with real process animation, see §6.6 —
are this template plus a plate. **Built: B-01, B-07, B-10, B-11, B-16, B-21, B-26, B-34 ship
against it;** see §11 for the two decisions that were made in the building.

**Deviation from the original text, adopted while building.** This section originally called
for "a simplified labelled SVG diagram" drawn for the purpose, and for `cutawayLayers`.
Neither survived contact with real drawings. Nothing is redrawn — the plates are donated
diagrams, normalised by `tools/build-anatomy-plates.mjs` — and instead of cutaway layers the
template has three label modes (**all**, **one at a time** with the rest of the drawing faded
back, and **none**, which leaves the pointers in place so a class can be asked to name the
parts). The third mode was not planned and is the one a teacher is most likely to reach for.

`flows` was not planned either, and is what stops this template being a picture viewer. Most
of these organs are only understandable as things with a direction, and "the right side pumps
to the lungs" is a claim about where blood *goes*. A flow is a route in plate coordinates,
traced along the vessel the drawing already draws, with a declared cargo
(`deoxygenated-blood`, `air`, `food`, …) that fixes its colour — so blue means the same thing
on the heart as it will on the lungs. Positions come from elapsed time rather than
accumulated state, so the picture is the same after one long step as after many short ones.

### 6.6 Process timeline template

New for the MVP. Config: `{ steps: [{time, label, highlightAnchors}], processGraph?:
simple compartment flow for a live readout }`. This is `engine-annotate`'s "story mode"
(already built) plus `Timeline` (already built), packaged as a reusable composition: click
play, watch labelled steps reveal in sequence, scrub back and forth. Covers reproduction/
germination/circulation-style "watch this unfold" simulations without new animation code
per topic.

### 6.7 Explanation panel (new, shared everywhere)

A single reusable component reading a small data shape attached to every catalog entry's
manifest:

```ts
explanation: {
  concept: string;        // 1-2 sentence plain-language summary
  keyPoints: string[];    // 3-5 bullets a teacher can read aloud
  formula?: string;       // e.g. "1/v + 1/u = 1/f"
  ncertRef: string;
}
```

Rendered next to every simulation, always in the same place, same component. This directly
serves the success criterion ("...and read the explanation") and costs one component, reused
by all ~149 catalog entries — the opposite of a per-simulation "content page."

### 6.8 Classroom / smart-board mode

Kept from the original plan's "teacher mode" idea, because it is now *more* relevant, not
less: large type, high contrast, a simple three-pane layout (diagram · controls ·
explanation) that reads from across a room. This is a CSS/layout concern on top of the
existing design system, not new architecture — a `data-classroom-mode` attribute on the
root plus token overrides, and default the app to it (there is no "consumer mobile mode" to
switch away from at this scope).

---

## 7. Catalog and coverage target

`packages/content` (new) holds a single typed catalog: subject → chapter → simulation,
built directly from `docs/SIMULATION-INVENTORY.md`, with each entry additionally tagged with
**which template it uses** and its **polish tier**:

| Tier | Meaning | Target count | What it gets |
|---|---|---|---|
| **Showcase** | The simulations actually demoed — one or two per chapter, chosen for pedagogical importance | ~20 | Full template capability, tuned defaults, reviewed explanation text, the sims worth spending extra polish time on |
| **Standard** | Everything else the templates can reach | as many of the remaining ~129 as templates cover | Config-only entry: template + `ReactionRegistry`/param data + explanation text. Functional, correct, visually consistent — not individually tuned |
| **Not covered** | No template reaches it without genuinely new engine work (e.g. most of `molecular` Ch 4, most of `engine-biology`'s art-heavy entries) | remainder | Listed in the catalog as "planned," app doesn't 404 on it, simply not built this pass |

This replaces the Phase 0 plan's "cut to a v1 core of 45–55 and let the platform's low
marginal cost fill in the rest over time" — under the MVP scope, the marginal cost is low
enough *immediately* (once templates exist) that the target is now "as much of the 149 as
the six templates above can reach," not a pre-selected subset. Realistic estimate: the six
templates in §6 reach roughly 90–110 of the 149 inventory entries as Standard-tier config;
the rest (mostly Ch 4 molecular structure and a handful of art-heavy biology diagrams) need
either a new small template or are left as "planned" for this pass.

---

## 8. Design system (kept, de-emphasised for mobile/device concerns)

Palette, token separation (`--brand-*` / `--accent-*` / `--sci-*`), typography, and motion
rules are **unchanged from Phase 0** — they were cheap, they're already built, and they're
what makes the demo look deliberate rather than default-Bootstrap. Two changes:

- **Classroom/smart-board mode (§6.8) is now the primary layout target**, not a secondary
  "teacher mode" bolted onto a consumer-first design. Large type and high contrast are the
  default, not an opt-in.
- **Mobile/touch optimisation is dropped.** The app should not *break* on a phone (it won't,
  since it's just a responsive React app), but no effort goes into touch-target sizing,
  offline caching, or a data-light mode — nobody is using this on a phone in the field.
  Accessibility keeps its cheap defaults (keyboard-operable controls, semantic HTML, the
  colour-blind-safe pairing rule for `--sci-*` tokens) because those were free; a
  WCAG-audit-grade pass is not attempted.

---

## 9. Testing and correctness — keep what's cheap, drop what isn't

Kept, because it was already built and costs nothing to keep exercising:
- **Determinism** (seeded PRNG, no wall-clock in `step()`) — free, and it's *why* a demo
  behaves identically every time a teacher runs it, which matters more here than
  reproducing bug reports at scale.
- **Physics/chemistry property tests** (mirror/lens formula checks, the balancer's
  build-time reaction-balance gate) — cheap, and they're what let templates be trusted
  without eyeballing every config entry's output.
- **jsdom render-smoke tests** — one per **showcase** simulation (not per catalog entry) to
  confirm the template + config actually mounts. Standard-tier config entries lean on the
  template's own smoke test plus a lightweight "every catalog entry's config is
  structurally valid" test (referenced substances/reactions exist, param ranges are sane) —
  much cheaper than a render test per entry and catches the actual failure mode (a typo'd
  config) just as well.

Dropped:
- **Playwright visual regression** — not worth the CI infrastructure at this scale; a
  teacher opening the app before class is the visual check.
- **60fps-on-a-mid-range-Android budget, `<300KB` bundle gate, Web Worker solvers** — these
  were sized for a large mobile user base. A teacher's classroom computer driving a smart
  board is not bandwidth- or CPU-constrained the same way. Keep basic hygiene (don't render
  3000 SVG nodes when Canvas is sitting right there, already built) but stop treating the
  budget numbers as a CI gate.
- **Scientific accuracy review pass "by a practising teacher per cluster"** — still a good
  idea if a teacher is available to look at the ~20 showcase sims before a demo; not a
  formal gated process for the ~129 standard-tier config entries.

---

## 10. Roadmap (school-MVP timeline — replaces the original commercial-scope roadmap)

Original roadmap estimated **~10 months** for the full inventory at commercial-product
depth. That estimate no longer applies: most of the cost it accounted for was per-simulation
custom rendering/control code, which the template-first approach in §6 eliminates for the
~129 standard-tier entries. Revised estimate below assumes one person continuing from the
current Phase 0 foundation, working at a pace suited to a school project, not a funded team.

### Phase 0 — Foundation (done)
Monorepo, kernel, `engine-annotate`, `ui` tokens/controls, `engine-physics` optics +
particles, `engine-chemistry` slice, two pilots (P-02, C-09) proving the architecture. See
the Phase 0 status note preserved in git history / the previous version of this document.
**No further work needed here** — this phase's output is exactly what §6's templates are
built on top of.

### Phase 1 — Build the six templates (1–2 weeks)
Generalise `ConcaveMirrorSim` → **ray-optics bench** (§6.1) and `DoubleDisplacementSim` →
**reaction/vessel bench** (§6.2) — both are extensions of code that already exists, not new
designs. Build **circuit board**, **field viewer**, **anatomy viewer**, **process timeline**
(§6.3–6.6) from scratch — each is small (a config schema, a scene builder, wiring into the
existing kernel/annotate primitives). Build the **explanation panel** (§6.7) and
**classroom mode** (§6.8). Stand up `packages/content`'s catalog structure and a real
Subject → Chapter → Simulation navigation UI in `apps/web` (replacing the current flat
two-link home page).

*Exit criteria:* one working config-driven simulation per template (6 total, on top of the
2 pilots), navigable from the catalog UI, each with an explanation panel.

#### Phase 1 status: four of six templates built

**Built:** the two templates that mattered most, generalised directly from the Phase 0
pilots as planned. **Ray-optics bench** (`packages/compositions/src/ray-optics-bench`)
covers plane mirrors, curved mirrors (concave/convex, one config toggle), and thin lenses
(convex/concave) — the mirror and lens ray-tracing math it's built on
(`buildMirrorPrincipalRays`/`buildLensPrincipalRays` in `engine-physics/optics`) was
refactored to share a common ray-tracing primitive rather than duplicated. **Reaction/vessel
bench** (`packages/compositions/src/reaction-vessel-bench`) covers any `ReactionRegistry`
entry via a reagent-slider config, with generalised precipitate (settling) and gas
(rising-bubble) particle effects driven by the reaction's declared `effects`. The
**explanation panel** (§6.7, in `packages/ui`) is built and wired into every available
simulation. **Classroom mode** (§6.8) is built as the CSS default, not a toggle. The
`packages/content` catalog is built with **all 149 inventory entries**, organised
Subject → Chapter → Simulation, each tagged `showcase`/`standard` and
`available`/`planned`; `apps/web` navigation (Home → Subject → Chapter → Simulation) is
built against it, and a "planned" entry renders an honest stub (title, summary, NCERT ref)
instead of a dead link.

Then, in the physics pass: the **circuit board** (§6.3) and **field viewer** (§6.4)
templates, each with its engine subsystem underneath — `engine-physics/circuits` (network
model, series/parallel solver, schematic layout) and `engine-physics/fields` (point-element
field model, RK4 streamline tracer, compass sampling). Both templates animate: charge dots
travelling at the local current, and direction markers travelling along field lines.

**Proven, not just built:** 20 catalog entries are wired end-to-end as pure config against
four templates:

| Chapter | Entries | Template |
|---|---|---|
| Ch 9 Light | P-01, P-02, P-03, P-10, P-11 | ray-optics bench |
| Ch 11 Electricity | P-27, P-28, P-31, P-32, P-33, P-34, P-35 | circuit board |
| Ch 12 Magnetism | P-37, P-38, P-39, P-40, P-41 | field viewer |
| Ch 1–2 Reactions | C-08, C-09, C-16 | reaction/vessel bench |

Every one of the twelve Ch 11/12 entries is a config object and an explanation — no
rendering, solving or control code per simulation. Series, parallel and mixed networks
differ *only* in the `network` value; Oersted, the thumb rule, the loop and the solenoid
differ *only* in which source the config names. That is the "config not code" claim the
re-scoping asked for, now at a scale where it is no longer arguable.

Two tests guard the seams: `catalogConsistency.test.ts` stops the catalog and the sim
registry drifting apart (it has already caught title mismatches twice), and
`allSims.render.test.tsx` mounts **every** entry the catalog marks available, driven off the
catalog itself — so a new entry is covered the moment it is added, with nobody having to
remember to write a test.

Then, in the second physics pass, four more templates and a refraction subsystem:

| Template | Covers | Entries |
|---|---|---|
| §6.9 refraction bench | Snell, slab, prism, dispersion, recombination, apparent depth, raindrop | P-07, P-08, P-09, P-19, P-20, P-21, P-22 |
| §6.10 plot bench | Relations rather than pictures | P-04, P-12, P-29, P-36 |
| §6.11 eye bench | The eye as a lens focusing onto a retina | P-14 – P-18 |
| §6.12 EM machine | The motor effect and its converse | P-42 – P-45 |

**Physics is now 37 of 46 entries built.**

A correctness pass over those four templates then found six things the tests as written had
not been asking about. They are recorded here because each is the kind of error that looks
right on screen:

- **The recombination scene drew a second prism but never traced light through it.** The
  tracer took one body. It now takes a chain (`traceRayThroughBodies`), and the second prism
  is placed *in the beam* rather than at a fixed spot — a translation changes no angle, only
  whether the light meets the glass. The deviation now reads 0.00° for every colour, which is
  the claim Fig 10.6 makes.
- **"Angle of incidence" was not the angle of incidence** for the prism and slab scenes — it
  tilted the ray about the horizontal, so on a prism the reading was out by half the
  refracting angle and `D = i + e − A` did not hold against the number on the slider. The
  prism now *turns* to meet a fixed horizontal beam, as it does on a lab table.
- **The raindrop was a 72-sided polygon.** Each facet quantises the surface normal by 2.5°,
  which is larger than the whole 2° spread of a rainbow: adjacent colours landed on different
  facets and left in directions a facet apart. The tracer now intersects circles exactly, and
  red comes back at 42.4° and violet at 40.6° — the NCERT values, out of nothing but water's
  refractive index.
- **A motor's torque was `Math.abs`-ed unconditionally,** so a slip-ring motor looked as
  though it worked perfectly well and the commutator had no reason to exist. The existing
  test passed either way; it now has a counterpart asserting that the torque *does* reverse
  without one.
- **One toggle labelled "reverse the current" repainted the magnet as well,** so P-42's key
  point — reverse both and the force is unchanged — could not be demonstrated. Split into
  two toggles.
- **Two plot entries drew curves off the top of a fixed axis** at their own default settings.
  The y axis can now grow with the data (`PlotAxis.grows`), never shrinking below the
  configured range so a small value still looks small.

Where a picture genuinely has to be exaggerated to be visible, there is now exactly one named
constant saying so: `DISPERSION_EXAGGERATION` for the prism spectrum, and
`FOCUS_ERROR_PX_PER_CM` for how far the eye's image misses its retina. The optical constants
themselves — including `CROWN_GLASS_CAUCHY`, which used to have the fudge baked into it — are
real values.

**Not yet built:** **process timeline** (§6.6) remains unbuilt. 101 catalog entries are
marked `planned`.

The **anatomy viewer** (§6.5) is built, and Ch 5–7's labelled-diagram entries ship against
it: B-01, B-07, B-10, B-11, B-16, B-21, B-26, B-34. Two things about it were decided in the
building and are worth recording, because neither was in the section above.

- **Part positions are read out of the drawings, not measured against them.** The plates are
  donated diagrams that arrived with their own labels and leader lines, so each drawing
  already knows where its parts are and where a name belongs. The build script removes the
  text; the config gives the label back the position the artist chose, at the end of a leader
  line that is already drawn. This is why an entry with fifteen parts is an afternoon's work
  rather than an afternoon of measuring pixels. See docs/ANATOMY-PLATES.md.
- **The plate gets a light ground of its own, in both themes.** These are ink-on-white
  drawings with no background; on the app's dark stage their outlines and leader lines
  disappear. Everything the template draws over a plate — labels, leaders, the scrim — is
  therefore coloured for paper rather than for the theme. It is the one place in the project
  where a colour is not a token, and the reason is that it is a property of the artwork.

It is also the first template whose transport is **conditional**. A labelled diagram does not
advance with time, so by default it offers a control for stepping through the parts rather
than a Play button that would appear to do something and not. But a config may declare
`flows` — routes traced along the vessels the drawing already shows, with something moving
along them — and then there is something to run and the transport appears.
`allSims.render.test.tsx` now asks for *controls* on every simulation page and for a
transport only where the entry actually animates.

B-11 uses it for the two circulations, and it is what turns that entry from a labelled
picture into the demonstration the chapter is actually about: the two streams are visibly
separate everywhere, which is the claim "double circulation" makes and the one a still
diagram asks a class to take on trust. The same mechanism is what B-07 (food along the gut),
B-10 (air down the airway) and B-16 (filtrate through the tubule) want next.

The nine physics entries still outstanding are each blocked on something specific, recorded
here rather than counted as nearly done:

- **P-06** (focal length by distant object) needs the ray-optics bench's fixed
  `distanceScale` to become adaptive — at u ≈ 250 cm the object lands off-stage today.
- **P-13** (combination bench) needs multiple elements on one axis.
- **P-05** (sign-convention trainer) is an exercise, not a simulation: it wants a
  question/answer interaction the platform has no component for.
- **P-23, P-24** (atmospheric refraction: twinkling stars, advanced sunrise) need a
  *graded* refractive index — light curving continuously through an atmosphere, rather than
  refracting at discrete surfaces as every body in the refraction engine does today.
- **P-25, P-26** (Tyndall, Rayleigh scattering) need a scattering model. Nothing in the
  optics engine scatters; it only refracts and reflects.
- **P-30** (electron drift) needs a conductor-interior view at a completely different scale
  from the circuit schematic.
- **P-46** (domestic wiring) is a labelled installation diagram rather than a solved
  circuit, so it wants the anatomy viewer (§6.5) more than the circuit board.

Shipping any of these as a config against an existing template would produce something that
looks like the neighbouring simulation rather than the demonstration the syllabus asks for.

### Phase 2 — Fill the catalog (2–4 weeks, most of the remaining time)
Work chapter by chapter, cheapest first: ray-optics (Ch 9–10, ~20 entries), reactions
(Ch 1–3, ~38 entries), circuits/fields (Ch 11–12, ~20 entries) — these three chapters
alone are ~78 of the 149 inventory entries and are fully covered by templates built in
Phase 1. Then biology (anatomy viewer + process timeline reach most of Ch 5–7, 13) to
whatever depth time allows. Ch 4 (molecular structure) and any biology entries with no
matching template are left as "planned" catalog stubs (§7) unless time remains.

Pick the **~20 showcase simulations** during this phase, not before — polish them (tuned
defaults, reviewed explanation copy, an extra pass on visual clarity) as they're built,
rather than as a separate final pass.

*Exit criteria:* the success criterion in §0 is demonstrably true for a real chapter — a
teacher can navigate to e.g. Ch 9 and run 4–5 simulations end to end with working controls
and explanations.

### Phase 3 — Classroom-readiness pass (a few days)
Walk the catalog in classroom mode on an actual large display if possible. Fix anything
that reads badly from a distance, any config entry that's visually broken, any explanation
text that's wrong or confusing. This is the "practising teacher review" from §9, scoped to
the showcase set plus a spot-check of standard entries.

**Total: roughly 3–6 weeks** from the current Phase 0 state to a demo-ready catalog covering
most of Ch 1–3, 9–12 and a meaningful chunk of Ch 5–8, 13 — versus the ~10 months the
original commercial-depth roadmap required for full inventory coverage. The gap is almost
entirely the template-first approach: most of what made the old roadmap slow was
per-simulation bespoke rendering code, which this plan does not write for standard-tier
entries.

### Sequencing rules
1. **Templates before content.** Do not write a second reaction/optics/anatomy config entry
   in bespoke code — if the template doesn't cover it yet, fix the template.
2. **Breadth checkpoint every session**: prefer finishing 5 config entries in a chapter over
   perfecting 1. Perfection is reserved for the showcase set, chosen deliberately (§7), not
   accumulated by default.
3. If a config entry turns out to need real new behaviour, that's a signal it might deserve
   showcase status (interesting enough to be worth the custom code) — or it's a sign the
   template needs a small, genuinely reusable extension. It is not a signal to special-case
   that one simulation.

---

## 11. What changed from the original commercial-scope plan, and why

This project was originally scoped as an extensible commercial simulation platform (thousands
of users, production infrastructure, months of hardening). It is a school project for
classroom smart-board demos with a handful of sessions. Everything below was cut or
downgraded for that reason — not because the ideas were wrong, but because they only pay for
themselves at a scale this project doesn't have.

**Dropped entirely:**
- Accounts/auth, analytics/telemetry, cloud/multi-tenant infrastructure — no users to
  authenticate, nothing to analyse, nothing to host at scale.
- The non-engineer **authoring tool** (§11.2 in the original plan) and `tools/svg-pipeline`
  — only worth building once enough people other than the developer are authoring content
  regularly. At this scale, editing a config file or an SVG directly is fine.
- **Hindi/i18n groundwork** — real value for a wide rollout, pure overhead for a single
  classroom's demo. Skip; the catalog data shape doesn't prevent adding it later.
- **PWA/offline caching, mobile touch optimisation, `<300KB` bundle budget, device-lab
  testing** — sized for a large mobile user base that doesn't exist here (§8, §9).
- **Playwright visual regression, Web Worker solvers, a formal per-cluster accuracy review
  process** — CI/process overhead sized for a team and a long content pipeline (§9).
- **The assessment/predict-then-observe layer** — a genuinely good idea (§11.6 in the
  original plan) and still cheap to add later given the parameter system, but not needed for
  a live demo where the teacher *is* the assessment. Not built this pass.

**Kept, because they were already free or already built:**
- The kernel (determinism, scene graph, params, timeline, anchors, probes) — Phase 0 work,
  costs nothing to keep, and is precisely what makes the template layer possible.
- The engine split (physics/chemistry/biology/annotate) and the package boundaries —
  right-sized already; the change is in how deep each engine goes (§5), not its existence.
- The design token system and colour-family separation — cheap, already built, and it's
  what makes the demo look considered rather than default.
- Copyright discipline (below) — costs nothing and avoids a real problem.

**Elevated (new emphasis):**
- **Templates (§6)** — was "Phase 1+, extracted opportunistically"; now the deliberate,
  first-built centrepiece of the whole plan.
- **Classroom/smart-board mode (§6.8, §8)** — was one bullet in the original suggestions
  list; now the primary UI target, since it's literally how this will be used.
- **The explanation panel (§6.7)** — new; directly serves the "read the explanation"
  success criterion, and didn't exist as a concept in the original plan.

**Unchanged:**
- **Copyright.** NCERT textbook content is copyrighted regardless of project scale. Do not
  trace textbook figures or paste chapter prose; build diagrams originally, reference NCERT
  only as alignment metadata (`ncertRef: 'Fig 9.7'`). This costs nothing and stays.
- **"Deterministic behaviour" and "biology" are in mild tension.** Biological processes look
  wrong when perfectly regular. The resolution is still *seeded* variation, not no
  variation — worth restating so nobody "fixes" the jitter by removing it.
- **Product naming.** `afbbslabmanual` is a working directory name; the `@sci/*` package
  scope is a neutral placeholder. Still an open, low-stakes decision — settle it whenever
  convenient, it's a find-and-replace either way.
