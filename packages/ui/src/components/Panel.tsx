import type { ReactNode } from 'react';
import './Panel.css';

export interface PanelProps {
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Panel({ title, children, className }: PanelProps) {
  return (
    <section className={`sci-panel${className ? ` ${className}` : ''}`}>
      {title ? <h3 className="sci-panel__title">{title}</h3> : null}
      {children}
    </section>
  );
}
