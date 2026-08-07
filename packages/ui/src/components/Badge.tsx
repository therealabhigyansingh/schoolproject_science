import { Icon, type IconName } from './Icon.js';
import './Badge.css';

export type BadgeTone = 'ready' | 'planned' | 'showcase' | 'info';

export interface BadgeProps {
  tone: BadgeTone;
  children: string;
  /** Overrides the tone's own icon. Omit it and the tone picks a sensible one. */
  icon?: IconName;
}

const TONE_ICON: Record<BadgeTone, IconName> = {
  ready: 'check',
  planned: 'planned',
  showcase: 'star',
  info: 'book',
};

/**
 * A status chip: "Ready to demonstrate", "Planned", "Showcase".
 *
 * The icon is not decoration. Ready and planned are the two states a teacher
 * scans a page of thirty cards for, and they must be distinguishable at a
 * glance, from the back of a room, by someone who cannot see the difference
 * between the green chip and the grey one. A filled tick and an empty clock
 * face differ in shape, so they survive both.
 */
export function Badge({ tone, children, icon }: BadgeProps) {
  return (
    <span className={`sci-badge sci-badge--${tone}`}>
      <Icon name={icon ?? TONE_ICON[tone]} size={14} />
      {children}
    </span>
  );
}
