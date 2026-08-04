import { AnnotationDefs } from '@sci/engine-annotate/react';
import { C09DoubleDisplacementView, P02ConcaveMirrorView, c09Manifest, p02Manifest } from '@sci/sims';
import { Link, Route, Routes } from 'react-router-dom';
import { HomePage } from './pages/HomePage.js';
import './styles/app-shell.css';

const SIMS = [p02Manifest, c09Manifest];

export function App() {
  return (
    <div className="app-shell">
      {/* Mounted once for the whole page — every sim's arrows reference the same shared marker ids (PLAN.md §5.4). */}
      <AnnotationDefs />
      <header className="app-shell__header">
        <Link to="/" className="app-shell__brand">
          Science Platform
        </Link>
        <nav className="app-shell__nav">
          {SIMS.map((sim) => (
            <Link key={sim.id} to={`/sim/${sim.id}`}>
              {sim.title}
            </Link>
          ))}
        </nav>
      </header>
      <main className="app-shell__main">
        <Routes>
          <Route path="/" element={<HomePage sims={SIMS} />} />
          <Route path="/sim/p02-concave-mirror" element={<P02ConcaveMirrorView />} />
          <Route path="/sim/c09-double-displacement" element={<C09DoubleDisplacementView />} />
        </Routes>
      </main>
    </div>
  );
}
