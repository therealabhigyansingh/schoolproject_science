# Anatomy plates

The drawings the **anatomy viewer** template (PLAN.md §6.5) labels. They live in `SVGS/` as
they arrived; `tools/build-anatomy-plates.mjs` prepares them into
`apps/web/public/anatomy/`, which is generated and gitignored. `pnpm dev` and `pnpm build`
both run it.

## How a plate is prepared

1. **A viewBox is guaranteed.** Several arrived with only `width`/`height`, some of it in
   millimetres. Part positions in a config are written in this coordinate system, so it has
   to exist and it has to be stable — `plates.test.ts` re-derives it from the source file and
   fails if a replacement drawing has different dimensions.
2. **The drawing's own text is removed.** The template supplies the labels instead: in NCERT
   vocabulary, in the app's type, at a size readable from the back of a room, revealable one
   at a time, and hideable so a class can be asked to name the parts. Several of these
   drawings were also labelled in French, Basque or Malayalam.
3. **Label frames are removed where a drawing had them** (`stripRects` / `stripBoxes` in
   `plates.ts`). Two of them drew a coloured card behind every label; with the text gone
   those are empty boxes.
4. **Labels that were converted to outlines are removed too** (`stripGlyphs`). Some drawings
   were saved with their text turned into shapes, so there is no `<text>` left to strip.
   They are still identified exactly rather than guessed at: the editor names a text object
   `text1234` or `flowRoot1234` and *keeps that id* when it outlines the letters, so the id
   records what the shape used to be.

   Styling looks like the obvious signal here and is not one. The first attempt matched
   anything carrying a `font-size`, which deleted the villus drawing entirely — its anatomy
   is drawn with paths that carry a full font declaration they never use. Match on the id.

What is deliberately **kept** is each drawing's own leader lines. They already point at the
right structures, so a config gives a label the position the artist gave it and it lands at
the end of a line that is already drawn.

## Where the part positions come from

They were read out of the source files rather than measured by eye. Each drawing's own
`<text>` elements give both the name of a part and where its label belongs; matching each
label to the nearest end of a leader line gives the point on the anatomy that the label
refers to. For the drawings that carry no text (the brain, the reproductive systems) the
positions were read off a rendered coordinate grid.

## Provenance — needs completing

These are donated diagrams, and the filenames match Wikimedia Commons conventions, but
**none of the files carries licence metadata** and the specific licence of each has not been
confirmed. For a school project shown on a classroom board this is low-risk, but the credit
line under each simulation currently says only "— Wikimedia Commons".

Before this is shown anywhere public, each row below wants its author and licence filled in,
and the `credit` string in `packages/compositions/src/anatomy-viewer/plates.ts` updated to
match.

| Plate | Source file | Used by | Author / licence |
|---|---|---|---|
| `heart` | Diagram_of_the_human_heart.svg | B-11 | _to confirm_ |
| `digestive-system` | Digestive_system_diagram_en.svg | B-07 | _to confirm_ |
| `respiratory-system` | Respiratory_system_complete_en.svg | B-10 | _to confirm_ |
| `nephron` | Nephron_illustration.svg | B-16 | _to confirm_ |
| `brain` | Brain_human_sagittal_section.svg | B-21 | _to confirm_ |
| `endocrine-glands` | Endocrine_English.svg | B-26 | _to confirm_ |
| `flower` | Mature_flower_diagram.svg | B-34 | _to confirm_ |
| `leaf` | Leaf_Structure.svg | B-01 | _to confirm_ |
| `blood-vessels` | Blood_vessels-en.svg | B-12 | _to confirm_ |
| `villus` | Intestinal_villus_simplified.svg | B-08 | _to confirm_ |
| `human-reproductive` | Male_and_female_anatomy.svg | — (B-36, B-37) | _to confirm_ |
| `synapse` | Synapse_diag1.svg | — (B-19) | _to confirm_ |
| `sarcomere` | Sarcomere.svg | — (B-22) | _to confirm_ |
| `amoeba` | Amoeba_proteus_TK-UT.svg | — (B-06, B-28) | _to confirm_ |
| `hydra` | Hydra.svg | — (B-31) | _to confirm_ |
| `chloroplast` | Chloroplast.svg | — (B-03) | _to confirm_ |

## Drawings in SVGS/ that are not plates yet

Registered plates with no catalog entry against them yet are marked "—" above: the drawing is
prepared and ready, and each needs only a config listing its parts.

One supplied drawing is **not usable by this template as it stands**:
`An_annotated_diagram_of_an_alveolus.svg` (alveolar gas exchange). Its labels are outlines,
like the blood-vessel and villus plates — but unlike those two it came from a tool that
numbered every element `p.0`, `p.1`, …, so nothing records which shapes were text and
`stripGlyphs` has nothing to match on. It needs a source with live text, or a redraw.

The remaining unused files
(`202107_Planaria.svg`, `Life_Cycle_of_Spirogyra.svg`, `Mycelium_rhizopus_stolonifer.svg`,
`Spinal_Cord_Cross-Section-Adapted.svg`) are usable but belong to entries whose point is a
*process* rather than a set of names — they want the process timeline template (§6.6), not
this one.
