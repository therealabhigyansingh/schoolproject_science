/**
 * Shared SVG marker defs, mounted once per page (not per simulation). SVG
 * `marker-end="url(#id)"` resolves as a same-document ID lookup, so a single
 * hidden `<svg>` of `<defs>` here is referenceable from every simulation's
 * own `<svg>` on the page — no per-simulation duplication.
 *
 * Marker fill uses `context-stroke`, which paints the arrowhead in whatever
 * colour the referencing path's `stroke` is set to (baseline-supported in
 * evergreen Chrome/Firefox/Safari as of 2024) — one marker definition works
 * for every `--sci-*` colour an arrow might use, with no per-colour marker
 * variants to maintain.
 */
export function AnnotationDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <marker id="sci-arrowhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
        </marker>
        <marker id="sci-dot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5">
          <circle cx="5" cy="5" r="4" fill="context-stroke" />
        </marker>
      </defs>
    </svg>
  );
}
