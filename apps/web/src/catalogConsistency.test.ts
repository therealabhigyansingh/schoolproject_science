import { CATALOG, availableEntries } from '@sci/content';
import { SIM_REGISTRY, getSimEntry } from '@sci/sims';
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

  it('every built simulation is reachable from the catalog', () => {
    // The other direction, and the one that actually went wrong: C-15 was
    // fully built and registered while its catalog entry still said
    // "planned", so nothing linked to it and no render test covered it. A
    // simulation nobody can navigate to may as well not exist.
    const reachable = new Set(availableEntries().map((entry) => entry.id));
    const listed = new Set(CATALOG.map((entry) => entry.id));
    for (const id of Object.keys(SIM_REGISTRY)) {
      expect(listed.has(id), `sim "${id}" is registered but is not in the catalog at all`).toBe(true);
      expect(reachable.has(id), `sim "${id}" is built and registered but its catalog entry is still marked "planned"`).toBe(true);
    }
  });
});
