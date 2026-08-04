import { AnnotationDefs } from '@sci/engine-annotate/react';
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
        <Link to="/" className="app-shell__brand">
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
