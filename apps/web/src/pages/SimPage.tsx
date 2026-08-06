import {
  CircuitBoardView,
  type CircuitBoardConfig,
  FieldViewerView,
  type FieldViewerConfig,
  RayOpticsBenchView,
  type RayOpticsBenchConfig,
  RefractionBenchView,
  type RefractionBenchConfig,
  PlotBenchView,
  type PlotBenchConfig,
  EyeBenchView,
  type EyeBenchConfig,
  EmMachineView,
  type EmMachineConfig,
  MoleculeBenchView,
  type MoleculeBenchConfig,
  ReactionVesselBenchView,
  type ReactionVesselBenchConfig,
} from '@sci/compositions';
import { chapterById, entryById } from '@sci/content';
import { type SimRegistryEntry, getSimEntry } from '@sci/sims';
import { ExplanationPanel, Panel } from '@sci/ui';
import { Link, useParams } from 'react-router-dom';

/**
 * The one place a template name becomes a component. The `never` fallthrough
 * is deliberate: adding a template to `TemplateName` without adding it here is
 * a compile error rather than a blank page at runtime.
 */
function TemplateView({ entry }: { entry: SimRegistryEntry }) {
  switch (entry.template) {
    case 'ray-optics-bench':
      return <RayOpticsBenchView config={entry.config as RayOpticsBenchConfig} />;
    case 'reaction-vessel-bench':
      return <ReactionVesselBenchView config={entry.config as ReactionVesselBenchConfig} />;
    case 'circuit-board':
      return <CircuitBoardView config={entry.config as CircuitBoardConfig} />;
    case 'field-viewer':
      return <FieldViewerView config={entry.config as FieldViewerConfig} />;
    case 'refraction-bench':
      return <RefractionBenchView config={entry.config as RefractionBenchConfig} />;
    case 'plot-bench':
      return <PlotBenchView config={entry.config as PlotBenchConfig} />;
    case 'eye-bench':
      return <EyeBenchView config={entry.config as EyeBenchConfig} />;
    case 'em-machine':
      return <EmMachineView config={entry.config as EmMachineConfig} />;
    case 'molecule-bench':
      return <MoleculeBenchView config={entry.config as MoleculeBenchConfig} />;
    default: {
      const unhandled: never = entry.template;
      throw new Error(`No view registered for template "${String(unhandled)}"`);
    }
  }
}

export function SimPage() {
  const { id } = useParams<{ id: string }>();
  const catalogEntry = id ? entryById(id) : undefined;
  const simEntry = id ? getSimEntry(id) : undefined;
  const chapter = catalogEntry ? chapterById(catalogEntry.chapterId) : undefined;

  if (!catalogEntry) {
    return (
      <div style={{ padding: 'var(--space-8)' }}>
        <p>Unknown simulation "{id}".</p>
        <Link to="/">← Home</Link>
      </div>
    );
  }

  const backHref = chapter ? `/subject/${chapter.subject}/${chapter.id}` : '/';

  if (!simEntry) {
    return (
      <div style={{ padding: 'var(--space-8)', maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Link to={backHref} style={{ fontSize: 13, color: 'var(--text-link)' }}>
          ← Back to {chapter?.title ?? 'chapter'}
        </Link>
        <Panel title={catalogEntry.title}>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{catalogEntry.summary}</p>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-tertiary)' }}>
            This simulation is planned but not yet built — see docs/SIMULATION-INVENTORY.md. NCERT reference: {catalogEntry.ncertRef}
          </p>
        </Panel>
      </div>
    );
  }

  return (
    // Deliberately NOT height:100%. Locking this page to the height of
    // .app-shell__main means it can never be taller than its scroll
    // container, so that container's overflow:auto never produces a
    // scrollbar — and the content, which genuinely needs more room than the
    // viewport, overflows its box and paints on top of whatever follows
    // instead. Letting the page grow to its natural height is what makes
    // .app-shell__main actually scroll.
    <div style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <Link to={backHref} style={{ fontSize: 13, color: 'var(--text-link)' }}>
        ← Back to {chapter?.title ?? 'chapter'}
      </Link>
      <TemplateView entry={simEntry} />
      <ExplanationPanel explanation={simEntry.explanation} />
    </div>
  );
}
