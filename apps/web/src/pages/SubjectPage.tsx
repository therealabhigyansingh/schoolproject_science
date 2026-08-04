import { CATALOG, CHAPTERS, type Subject } from '@sci/content';
import { Panel } from '@sci/ui';
import { Link, useParams } from 'react-router-dom';

const SUBJECT_LABEL: Record<Subject, string> = { physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology' };

export function SubjectPage() {
  const { subject } = useParams<{ subject: Subject }>();
  const chapters = CHAPTERS.filter((c) => c.subject === subject);

  return (
    <div style={{ padding: 'var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)', maxWidth: 960, margin: '0 auto' }}>
      <div>
        <Link to="/" style={{ fontSize: 13, color: 'var(--text-link)' }}>
          ← All subjects
        </Link>
        <h1 style={{ fontSize: 28, margin: '4px 0 0' }}>{subject ? SUBJECT_LABEL[subject] : ''}</h1>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {chapters.map((chapter) => {
          const entries = CATALOG.filter((e) => e.chapterId === chapter.id);
          const available = entries.filter((e) => e.status === 'available').length;
          return (
            <Link key={chapter.id} to={`/subject/${subject}/${chapter.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <Panel>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontWeight: 600, fontSize: 15 }}>
                    Ch {chapter.number}. {chapter.title}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                    {entries.length} simulations{available > 0 ? ` · ${available} ready` : ''}
                  </span>
                </div>
              </Panel>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
