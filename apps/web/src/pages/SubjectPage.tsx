import { CATALOG, CHAPTERS, type Subject } from '@sci/content';
import { Icon, Panel } from '@sci/ui';
import { Link, useParams } from 'react-router-dom';
import './SubjectPage.css';

const SUBJECT_LABEL: Record<Subject, string> = { physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology' };

export function SubjectPage() {
  const { subject } = useParams<{ subject: Subject }>();
  const chapters = CHAPTERS.filter((c) => c.subject === subject);
  const label = subject ? SUBJECT_LABEL[subject] : '';

  return (
    <div className="page">
      <Link to="/" className="page__back">
        <Icon name="back" size={18} />
        All subjects
      </Link>

      <header className="page__header">
        <h1 className="page__title">{label}</h1>
        <p className="page__lede">Choose the chapter you are teaching. The bar on each one shows how many of its simulations are built and ready.</p>
      </header>

      <div className="page__list">
        {chapters.map((chapter) => {
          const entries = CATALOG.filter((e) => e.chapterId === chapter.id);
          const available = entries.filter((e) => e.status === 'available').length;
          const percent = entries.length > 0 ? Math.round((available / entries.length) * 100) : 0;
          return (
            <Link key={chapter.id} to={`/subject/${subject}/${chapter.id}`} className="card-link">
              <Panel interactive className="chapter-row">
                <span className="chapter-row__number" aria-hidden="true">
                  {chapter.number}
                </span>
                <span className="chapter-row__body">
                  <span className="chapter-row__title">{`Ch ${chapter.number}. ${chapter.title}`}</span>
                  <span className="chapter-row__meta">
                    {available} of {entries.length} simulations ready
                  </span>
                  {/*
                   * A progress bar with its own text above it. The bar is the
                   * thing you see from across the room; the sentence is the
                   * thing that is actually accessible, and the bar is hidden
                   * from screen readers so it is not read out twice.
                   */}
                  <span className="chapter-row__bar" aria-hidden="true">
                    <span className="chapter-row__fill" style={{ width: `${percent}%` }} />
                  </span>
                </span>
                <Icon name="chevron" size={20} />
              </Panel>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
