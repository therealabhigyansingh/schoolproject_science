import { AnnotationDefs } from '@sci/engine-annotate/react';
import { Icon } from '@sci/ui';
import { Link, Route, Routes } from 'react-router-dom';
import { ChapterPage } from './pages/ChapterPage.js';
import { HomePage } from './pages/HomePage.js';
import { SimPage } from './pages/SimPage.js';
import { SubjectPage } from './pages/SubjectPage.js';
import './styles/app-shell.css';

export function App() {
  return (
    <div className="app-shell">
      {/* Mounted once for the whole page — every sim's arrows reference the same shared marker ids (PLAN.md §5.4). */}
      <AnnotationDefs />
      <header className="app-shell__header">
        {/*
         * The wordmark is the way home, and it says so: a house and the word
         * "Home" next to the title, rather than the convention that a logo is
         * secretly a link — which is only obvious to people who already knew.
         */}
        <Link to="/" className="app-shell__brand" aria-label="Home — CBSE Class 10 Science">
          <span className="app-shell__mark" aria-hidden="true">
            <Icon name="home" size={18} />
          </span>
          CBSE Class 10 Science
        </Link>
      </header>
      <main className="app-shell__main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/subject/:subject" element={<SubjectPage />} />
          <Route path="/subject/:subject/:chapterId" element={<ChapterPage />} />
          <Route path="/sim/:id" element={<SimPage />} />
        </Routes>
      </main>
    </div>
  );
}
