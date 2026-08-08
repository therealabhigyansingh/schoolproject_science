import {
  AnatomyViewerView,
  type AnatomyViewerConfig,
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
import { Badge, ExplanationPanel, Icon, Panel } from '@sci/ui';
import { Link, useParams } from 'react-router-dom';
import './SimPage.css';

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
    case 'anatomy-viewer':
      return <AnatomyViewerView config={entry.config as AnatomyViewerConfig} />;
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
      <div className="sim-page">
        <Panel title="We could not find that one" className="sim-page__stub">
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            There is no simulation with the code "{id}". It may have been renamed. Go back to the start and pick it from the list.
          </p>
          <Link to="/" className="page__back">
            <Icon name="home" size={18} />
            Back to the start
          </Link>
        </Panel>
      </div>
    );
  }

  const backHref = chapter ? `/subject/${chapter.subject}/${chapter.id}` : '/';

  if (!simEntry) {
    return (
      <div className="sim-page">
        <Link to={backHref} className="page__back">
          <Icon name="back" size={18} />
          Back to {chapter?.title ?? 'chapter'}
        </Link>
        <Panel title={catalogEntry.title} className="sim-page__stub">
          <Badge tone="planned">Planned</Badge>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 15, lineHeight: 1.6 }}>{catalogEntry.summary}</p>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-tertiary)' }}>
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
    <div className="sim-page">
      <div className="sim-page__bar">
        <Link to={backHref} className="page__back">
          <Icon name="back" size={18} />
          Back to {chapter?.title ?? 'chapter'}
        </Link>
        <Badge tone="ready">Ready to demonstrate</Badge>
      </div>
      <p className="sim-page__hint">
        <Icon name="book" size={20} />
        <span>
          {simEntry.template === 'anatomy-viewer' ? (
            <>
              Use the controls on the right to step through the parts one at a time — the diagram dims around whichever one you are on. Hover any
              marker to see what it is, or hide the labels and ask the class to name them. The explanation underneath is written to be read aloud.
            </>
          ) : (
            <>
              Move the sliders on the right to change the setup — the drawing and the numbers update as you go. Press Play to start it, and Start
              over to put everything back. The explanation underneath is written to be read aloud.
            </>
          )}
        </span>
      </p>
      <TemplateView entry={simEntry} />
      <ExplanationPanel explanation={simEntry.explanation} />
    </div>
  );
}
