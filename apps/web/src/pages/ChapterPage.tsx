import { chapterById, entriesForChapter, type Subject } from '@sci/content';
import { Badge, Icon, Panel } from '@sci/ui';
import { Link, useParams } from 'react-router-dom';
import './ChapterPage.css';

export function ChapterPage() {
  const { subject, chapterId } = useParams<{ subject: Subject; chapterId: string }>();
  const chapter = chapterId ? chapterById(chapterId) : undefined;
  const entries = chapterId ? entriesForChapter(chapterId) : [];
  const ready = entries.filter((e) => e.status === 'available').length;

  return (
    <div className="page page--wide">
      <Link to={`/subject/${subject}`} className="page__back">
        <Icon name="back" size={18} />
        All chapters
      </Link>

      <header className="page__header">
        <h1 className="page__title page__title--small">{chapter ? `Ch ${chapter.number}. ${chapter.title}` : 'Chapter'}</h1>
        <p className="page__lede">
          {ready > 0
            ? `Tap any card marked "Ready to demonstrate" to open it on the board. The greyed-out ones are still being built.`
            : `The simulations for this chapter are still being built.`}
        </p>
      </header>

      <div className="page__grid page__grid--sims">
        {entries.map((entry) => {
          const available = entry.status === 'available';
          return (
            <Link key={entry.id} to={`/sim/${entry.id}`} className="card-link">
              <Panel interactive className={available ? 'sim-card' : 'sim-card sim-card--planned'}>
                <div className="sim-card__head">
                  <h2 className="sim-card__title">{entry.title}</h2>
                  {entry.tier === 'showcase' ? <Badge tone="showcase">Showcase</Badge> : null}
                </div>
                <p className="sim-card__summary">{entry.summary}</p>
                <div className="sim-card__foot">
                  <Badge tone={available ? 'ready' : 'planned'}>{available ? 'Ready to demonstrate' : 'Planned'}</Badge>
                </div>
              </Panel>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
