import type { AnatomyViewerConfig, CircuitBoardConfig, FieldViewerConfig, RayOpticsBenchConfig, ReactionVesselBenchConfig, RefractionBenchConfig, PlotBenchConfig, EyeBenchConfig, EmMachineConfig, MoleculeBenchConfig } from '@sci/compositions';
import type { Explanation } from '@sci/ui';

/** Every template a catalog entry may be built against (PLAN.md §6). */
export type TemplateName =
  | 'ray-optics-bench'
  | 'reaction-vessel-bench'
  | 'circuit-board'
  | 'field-viewer'
  | 'refraction-bench'
  | 'plot-bench'
  | 'eye-bench'
  | 'em-machine'
  | 'molecule-bench'
  | 'anatomy-viewer';

export type TemplateConfig =
  | RayOpticsBenchConfig
  | ReactionVesselBenchConfig
  | CircuitBoardConfig
  | FieldViewerConfig
  | RefractionBenchConfig
  | PlotBenchConfig
  | EyeBenchConfig
  | EmMachineConfig
  | MoleculeBenchConfig
  | AnatomyViewerConfig;

export interface SimRegistryEntry {
  readonly id: string;
  readonly template: TemplateName;
  readonly config: TemplateConfig;
  readonly explanation: Explanation;
}
