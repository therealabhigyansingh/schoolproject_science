import { BIOLOGY_ENTRIES } from './entries/biology.js';
import { CHEMISTRY_ENTRIES } from './entries/chemistry.js';
import { ELECTRICITY_ENTRIES } from './entries/electricity.js';
import { FORMULA_ENTRIES } from './entries/formulas.js';
import { MACHINE_ENTRIES } from './entries/machines.js';
import { VISION_ENTRIES } from './entries/vision.js';
import { MAGNETISM_ENTRIES } from './entries/magnetism.js';
import { OPTICS_ENTRIES } from './entries/optics.js';
import { REFRACTION_ENTRIES } from './entries/refraction.js';
import { STRUCTURE_ENTRIES } from './entries/structures.js';
import type { SimRegistryEntry } from './entries/types.js';

export type { SimRegistryEntry, TemplateConfig, TemplateName } from './entries/types.js';

/**
 * The registry of catalog entries that actually have a working simulation
 * wired up (PLAN.md §6, §7 — "available" tier in @sci/content's catalog).
 * Each entry is a config object against one of the templates, plus a
 * teacher-facing explanation — no simulation-specific rendering code.
 *
 * Split per chapter under `entries/` rather than kept as one object: the list
 * grows with every syllabus item, and a chapter is the unit a reviewer checks.
 */
export const SIM_REGISTRY: Record<string, SimRegistryEntry> = {
  ...OPTICS_ENTRIES,
  ...REFRACTION_ENTRIES,
  ...FORMULA_ENTRIES,
  ...VISION_ENTRIES,
  ...MACHINE_ENTRIES,
  ...ELECTRICITY_ENTRIES,
  ...MAGNETISM_ENTRIES,
  ...CHEMISTRY_ENTRIES,
  ...STRUCTURE_ENTRIES,
  ...BIOLOGY_ENTRIES,
};

export function getSimEntry(id: string): SimRegistryEntry | undefined {
  return SIM_REGISTRY[id];
}
