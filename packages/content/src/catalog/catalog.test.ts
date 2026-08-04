import { describe, expect, it } from 'vitest';
import { CHAPTERS, chapterById } from '../chapters.js';
import { CATALOG, availableEntries, entryById } from './index.js';

describe('catalog integrity', () => {
  it('has 149 entries, matching docs/SIMULATION-INVENTORY.md', () => {
    expect(CATALOG.length).toBe(149);
  });

  it('every entry has a unique id', () => {
    const ids = CATALOG.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every entry references a real chapter', () => {
    for (const entry of CATALOG) {
      expect(chapterById(entry.chapterId), `entry ${entry.id} references unknown chapter "${entry.chapterId}"`).toBeDefined();
    }
  });

  it('every entry has a non-empty title, summary, and ncertRef', () => {
    for (const entry of CATALOG) {
      expect(entry.title.length, entry.id).toBeGreaterThan(0);
      expect(entry.summary.length, entry.id).toBeGreaterThan(0);
      expect(entry.ncertRef.length, entry.id).toBeGreaterThan(0);
    }
  });

  it('every "available" entry declares which template it uses', () => {
    for (const entry of availableEntries()) {
      expect(entry.template, `available entry ${entry.id} has no template`).toBeTruthy();
    }
  });

  it('every chapter has at least one catalog entry', () => {
    for (const chapter of CHAPTERS) {
      const count = CATALOG.filter((e) => e.chapterId === chapter.id).length;
      expect(count, `chapter ${chapter.id} has no entries`).toBeGreaterThan(0);
    }
  });

  it('entryById resolves a known id and returns undefined for an unknown one', () => {
    expect(entryById('P-02')?.title).toContain('Concave');
    expect(entryById('does-not-exist')).toBeUndefined();
  });
});
