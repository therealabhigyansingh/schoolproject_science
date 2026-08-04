import { availableEntries } from '@sci/content';
import { getSimEntry } from '@sci/sims';
import { describe, expect, it } from 'vitest';

/**
 * Guards against the catalog (@sci/content, what the navigation UI shows)
 * and the sim registry (@sci/sims, what actually renders) drifting apart —
 * exactly the class of bug where a title gets updated in one place and not
 * the other, and a render-smoke test only catches it by accident.
 */
describe('catalog <-> sim registry consistency', () => {
  it('every "available" catalog entry has a matching registry entry', () => {
    for (const entry of availableEntries()) {
      expect(getSimEntry(entry.id), `catalog entry ${entry.id} is "available" but has no SIM_REGISTRY entry`).toBeDefined();
    }
  });

  it('every registry entry has a matching "available" catalog entry with the same title', () => {
    for (const entry of availableEntries()) {
      const simEntry = getSimEntry(entry.id);
      if (!simEntry) continue;
      expect(simEntry.config.title, `catalog/registry title mismatch for ${entry.id}`).toBe(entry.title);
    }
  });
});
