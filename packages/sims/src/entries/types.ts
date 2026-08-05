import type { CircuitBoardConfig, FieldViewerConfig, RayOpticsBenchConfig, ReactionVesselBenchConfig } from '@sci/compositions';
import type { Explanation } from '@sci/ui';

/** Every template a catalog entry may be built against (PLAN.md §6). */
export type TemplateName = 'ray-optics-bench' | 'reaction-vessel-bench' | 'circuit-board' | 'field-viewer';

export type TemplateConfig = RayOpticsBenchConfig | ReactionVesselBenchConfig | CircuitBoardConfig | FieldViewerConfig;

export interface SimRegistryEntry {
  readonly id: string;
  readonly template: TemplateName;
  readonly config: TemplateConfig;
  readonly explanation: Explanation;
}
