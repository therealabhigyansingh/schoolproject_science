/**
 * The Subject → Chapter → Simulation catalog (PLAN.md §7). Pure data — no
 * React, no engine imports — so it can be read by the navigation UI, a
 * future authoring pass, or a test that checks catalog integrity, without
 * pulling in rendering code.
 */
export type Subject = 'physics' | 'chemistry' | 'biology';

export interface ChapterInfo {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly subject: Subject;
}

export type CatalogTier = 'showcase' | 'standard';
export type CatalogStatus = 'available' | 'planned';

export interface CatalogEntry {
  /** Matches the docs/SIMULATION-INVENTORY.md id, e.g. "P-02". */
  readonly id: string;
  readonly chapterId: string;
  readonly title: string;
  readonly tier: CatalogTier;
  readonly status: CatalogStatus;
  readonly ncertRef: string;
  readonly summary: string;
  /** Which template (PLAN.md §6) this entry is built on, once `status: 'available'`. */
  readonly template?: string;
}
