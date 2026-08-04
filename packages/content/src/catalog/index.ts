import type { CatalogEntry } from '../types.js';
import { PHYSICS_CATALOG } from './physics.js';
import { CHEMISTRY_CATALOG } from './chemistry.js';
import { BIOLOGY_CATALOG } from './biology.js';

/** The full Subject → Chapter → Simulation catalog (PLAN.md §7), built from docs/SIMULATION-INVENTORY.md. */
export const CATALOG: readonly CatalogEntry[] = [...PHYSICS_CATALOG, ...CHEMISTRY_CATALOG, ...BIOLOGY_CATALOG];

export function entriesForChapter(chapterId: string): CatalogEntry[] {
  return CATALOG.filter((e) => e.chapterId === chapterId);
}

export function entryById(id: string): CatalogEntry | undefined {
  return CATALOG.find((e) => e.id === id);
}

export function availableEntries(): CatalogEntry[] {
  return CATALOG.filter((e) => e.status === 'available');
}

export function showcaseEntries(): CatalogEntry[] {
  return CATALOG.filter((e) => e.tier === 'showcase');
}
