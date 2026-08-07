import type { ReactElement } from 'react';

/**
 * The icon set, drawn inline rather than pulled from a font or a package.
 *
 * Two reasons. It is a dozen shapes, so a dependency would cost more than it
 * saves; and every one of them is drawn on the same 24-unit grid with the same
 * 2-unit stroke, which is what makes a row of them look like a set rather than
 * like clip art. They inherit `currentColor`, so an icon is always exactly the
 * colour of the text beside it.
 *
 * These are navigational, and the brief they answer is "no visual jargon": an
 * icon here is never the only label. Every one of them is used next to a word.
 */
export type IconName =
  | 'home'
  | 'back'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'check'
  | 'planned'
  | 'star'
  | 'play'
  | 'pause'
  | 'step'
  | 'reset'
  | 'book'
  | 'chevron';

/** Stroked outlines on a 24×24 grid; `fill` is used only where a shape must read as solid. */
const PATHS: Record<IconName, ReactElement> = {
  home: (
    <>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.8V20h13V9.8" />
      <path d="M9.8 20v-5.4h4.4V20" />
    </>
  ),
  back: (
    <>
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </>
  ),
  // A ray meeting a prism and coming out bent: light, which is what Class 10
  // physics here is mostly about.
  physics: (
    <>
      <path d="M12 4 3.5 19h17L12 4Z" />
      <path d="M1.5 11h5.2" />
      <path d="M17.4 15.5h5.1" />
      <path d="M17.9 12.5h4.6" />
    </>
  ),
  // A conical flask with something in it.
  chemistry: (
    <>
      <path d="M10 3h4" />
      <path d="M11 3v6.2L5.6 18a2 2 0 0 0 1.7 3h9.4a2 2 0 0 0 1.7-3L13 9.2V3" />
      <path d="M8.2 14h7.6" />
    </>
  ),
  // A leaf with its midrib.
  biology: (
    <>
      <path d="M4 20c-1.5-7 3-15 16-16 1 12-5 16-11 16-2.2 0-3.8-.6-5-1.3" />
      <path d="M4.5 19.5C8 16 12 13 17 10.5" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.2 12.2 2.6 2.6 5-5.4" />
    </>
  ),
  // An open circle with a clock hand: not done yet, rather than failed.
  planned: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.6V12l3 1.8" />
    </>
  ),
  star: <path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9L12 3.6Z" />,
  play: <path d="M8 5.2v13.6L19 12 8 5.2Z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  step: (
    <>
      <path d="M6 5.2v13.6L15 12 6 5.2Z" fill="currentColor" stroke="none" />
      <path d="M18 5v14" />
    </>
  ),
  reset: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" />
      <path d="M4 4.5V10h5.5" />
    </>
  ),
  book: (
    <>
      <path d="M4 4.5h5.5A2.5 2.5 0 0 1 12 7v13a2 2 0 0 0-2-2H4V4.5Z" />
      <path d="M20 4.5h-5.5A2.5 2.5 0 0 0 12 7v13a2 2 0 0 1 2-2h6V4.5Z" />
    </>
  ),
  chevron: <path d="m9.5 6 6 6-6 6" />,
};

export interface IconProps {
  name: IconName;
  /** Edge length in pixels. Nav icons are large on purpose — 28 and up. */
  size?: number;
  className?: string;
}

/**
 * Always `aria-hidden`. An icon in this interface accompanies a label, so
 * announcing it would make a screen reader say everything twice — and if a
 * pictogram ever ends up somewhere with no words beside it, that is the bug,
 * not the missing alt text.
 */
export function Icon({ name, size = 20, className }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
