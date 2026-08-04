import { CHAPTERS, type Subject } from '@sci/content';
import { Panel } from '@sci/ui';
import { Link } from 'react-router-dom';

const SUBJECTS: { id: Subject; label: string; blurb: string }[] = [
  { id: 'physics', label: 'Physics', blurb: 'Light, electricity, magnetism' },
  { id: 'chemistry', label: 'Chemistry', blurb: 'Reactions, acids and bases, metals, carbon' },
  { id: 'biology', label: 'Biology', blurb: 'Life processes, reproduction, heredity, environment' },
];

export function HomePage() {
  return (
    <div style={{ padding: 'var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-6)', maxWidth: 960, margin: '0 auto' }}>
      <div>
        <h1 style={{ fontSize: 32, margin: 0, color: 'var(--text-primary)' }}>CBSE Class 10 Science</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 15, maxWidth: 640 }}>
          Select a subject, then a chapter, then a simulation to demonstrate on the board.
        </p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 'var(--space-5)' }}>
        {SUBJECTS.map((subject) => {
          const chapterCount = CHAPTERS.filter((c) => c.subject === subject.id).length;
          return (
            <Link key={subject.id} to={`/subject/${subject.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <Panel title={subject.label}>
                <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>{subject.blurb}</p>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--text-tertiary)' }}>{chapterCount} chapters</p>
              </Panel>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
