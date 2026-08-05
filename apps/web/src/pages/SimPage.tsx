import { RayOpticsBenchView, type RayOpticsBenchConfig, ReactionVesselBenchView, type ReactionVesselBenchConfig } from '@sci/compositions';
import { chapterById, entryById } from '@sci/content';
import { getSimEntry } from '@sci/sims';
import { ExplanationPanel, Panel } from '@sci/ui';
import { Link, useParams } from 'react-router-dom';

function TemplateView({ template, config }: { template: 'ray-optics-bench' | 'reaction-vessel-bench'; config: RayOpticsBenchConfig | ReactionVesselBenchConfig }) {
  if (template === 'ray-optics-bench') return <RayOpticsBenchView config={config as RayOpticsBenchConfig} />;
  return <ReactionVesselBenchView config={config as ReactionVesselBenchConfig} />;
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
      <TemplateView template={simEntry.template} config={simEntry.config} />
      <ExplanationPanel explanation={simEntry.explanation} />
    </div>
  );
}
