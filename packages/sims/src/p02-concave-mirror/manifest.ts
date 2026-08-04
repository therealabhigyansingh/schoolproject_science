/** Simulation manifest (PLAN.md §9): every sim declares which NCERT content it derives from and its inventory tier. */
export const manifest = {
  id: 'p02-concave-mirror',
  title: 'Concave & Convex Mirror Ray Diagram',
  subject: 'physics',
  tier: 'T1' as const,
  ncertRef: 'Ch 9 Light — Reflection and Refraction, §9.2, Fig 9.7, Activity 9.5',
  engines: ['optics', 'annotate'] as const,
  summary:
    'Drag the object through all six standard positions in front of a concave or convex mirror and watch the three principal rays construct the image live, solved by the mirror formula rather than scripted per-position.',
};
