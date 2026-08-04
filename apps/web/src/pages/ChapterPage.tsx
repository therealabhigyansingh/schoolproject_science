import { chapterById, entriesForChapter, type Subject } from '@sci/content';
import { Panel } from '@sci/ui';
import { Link, useParams } from 'react-router-dom';
import './ChapterPage.css';

export function ChapterPage() {
  const { subject, chapterId } = useParams<{ subject: Subject; chapterId: string }>();
  const chapter = chapterId ? chapterById(chapterId) : undefined;
  const entries = chapterId ? entriesForChapter(chapterId) : [];

  return (
    <div style={{ padding: 'var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)', maxWidth: 1100, margin: '0 auto' }}>
      <div>
        <Link to={`/subject/${subject}`} style={{ fontSize: 13, color: 'var(--text-link)' }}>
          ← Back
        </Link>
        <h1 style={{ fontSize: 26, margin: '4px 0 0' }}>
          {chapter ? `Ch ${chapter.number}. ${chapter.title}` : 'Chapter'}
        </h1>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-4)' }}>
        {entries.map((entry) => (
          <Link key={entry.id} to={`/sim/${entry.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <Panel className={entry.status === 'planned' ? 'chapter-card chapter-card--planned' : 'chapter-card'}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{entry.title}</span>
                {entry.tier === 'showcase' ? <span className="chapter-card__badge">Showcase</span> : null}
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>{entry.summary}</p>
              <span style={{ fontSize: 11, color: entry.status === 'available' ? 'var(--sci-success)' : 'var(--text-tertiary)' }}>
                {entry.status === 'available' ? '● Ready to demonstrate' : '○ Planned'}
              </span>
            </Panel>
          </Link>
        ))}
      </div>
    </div>
  );
}
