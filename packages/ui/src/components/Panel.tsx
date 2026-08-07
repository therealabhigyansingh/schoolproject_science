import type { ReactNode } from 'react';
import './Panel.css';

export interface PanelProps {
  title?: string;
  children: ReactNode;
  className?: string;
  /**
   * Set on a card that is itself a link or a button, so it lifts and takes a
   * blue edge under the pointer. Not the default: most panels are containers,
   * and a container that reacts to the mouse is a container that looks
   * clickable and is not.
   */
  interactive?: boolean;
}

export function Panel({ title, children, className, interactive }: PanelProps) {
  const classes = ['sci-panel', interactive ? 'sci-panel--interactive' : '', className].filter(Boolean).join(' ');
  return (
    <section className={classes}>
      {title ? <h3 className="sci-panel__title">{title}</h3> : null}
      {children}
    </section>
  );
}
