import { CATALOG, CHAPTERS, type Subject } from '@sci/content';
import { Icon, type IconName, Panel } from '@sci/ui';
import { Link } from 'react-router-dom';
import './HomePage.css';

const SUBJECTS: { id: Subject; label: string; icon: IconName; blurb: string }[] = [
  { id: 'physics', label: 'Physics', icon: 'physics', blurb: 'Light, electricity and magnetism' },
  { id: 'chemistry', label: 'Chemistry', icon: 'chemistry', blurb: 'Reactions, acids and bases, metals, carbon' },
  { id: 'biology', label: 'Biology', icon: 'biology', blurb: 'Life processes, reproduction, heredity, environment' },
];

/**
 * The first screen. Its whole job is to make the next click obvious, so it
 * carries one instruction, three large targets, and nothing else — no
 * dashboard, no recent items, no search box for a catalogue small enough to
 * read. Someone who has never seen the app should get to a simulation in three
 * clicks without being told how.
 */
export function HomePage() {
  const ready = CATALOG.filter((entry) => entry.status === 'available').length;

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">CBSE Class 10 Science</h1>
        <p className="page__lede">
          {ready} ready-to-project simulations for the board. Pick a subject to begin — then a chapter, then the demonstration you want. You can
          always get back with the Home button at the top.
        </p>
      </header>

      <div className="page__grid page__grid--subjects">
        {SUBJECTS.map((subject) => {
          const chapterCount = CHAPTERS.filter((c) => c.subject === subject.id).length;
          const readyHere = CATALOG.filter(
            (entry) => entry.status === 'available' && CHAPTERS.some((c) => c.id === entry.chapterId && c.subject === subject.id),
          ).length;
          return (
            <Link key={subject.id} to={`/subject/${subject.id}`} className="card-link">
              <Panel interactive className="subject-card">
                <span className="subject-card__icon" aria-hidden="true">
                  <Icon name={subject.icon} size={34} />
                </span>
                <h2 className="subject-card__label">{subject.label}</h2>
                <p className="subject-card__blurb">{subject.blurb}</p>
                <p className="subject-card__count">
                  {chapterCount} chapters · {readyHere} ready
                </p>
                <span className="subject-card__go">
                  Open {subject.label}
                  <Icon name="chevron" size={16} />
                </span>
              </Panel>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
