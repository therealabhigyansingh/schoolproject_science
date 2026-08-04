import { SceneStage, type SceneStageHandle, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { RayOpticsBenchConfig } from './config.js';
import { BENCH } from './geometry.js';
import { RayOpticsBenchSim } from './RayOpticsBenchSim.js';

export interface RayOpticsBenchViewProps {
  config: RayOpticsBenchConfig;
}

/**
 * The reusable view half of the ray-optics bench template (PLAN.md §6.1).
 * A catalog entry using this template supplies only a config object — this
 * component (diagram + controls + readouts) is shared by every one of
 * them.
 */
export function RayOpticsBenchView({ config }: RayOpticsBenchViewProps) {
  const sim = useMemo(() => new RayOpticsBenchSim(config), [config]);
  const stageRef = useRef<SceneStageHandle | null>(null);
  const controls = useSimulationLoop(sim, stageRef, { autoplay: true });

  useSyncExternalStore(
    (onChange) => sim.params.subscribe(onChange),
    () => sim.params.getAll(),
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', height: '100%', minHeight: 0 }}>
      <Panel title={config.title}>
        <div style={{ flex: 1, minHeight: 380 }}>
          <SceneStage ref={stageRef} viewBox={[0, 0, BENCH.viewBoxWidth, BENCH.viewBoxHeight]} ariaLabel={sim.describeState()} />
        </div>
        <PlaybackControls controls={controls} />
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{sim.describeState()}</p>
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', minHeight: 0, overflow: 'auto' }}>
        <Panel title="Parameters">
          <ParamControls controller={sim.params} />
        </Panel>
        <Panel title="Readouts">
          <Readout label="Image distance (v)" value={sim.probes.getFormatted('imageDistance') ?? '—'} />
          <Readout label="Magnification (m)" value={sim.probes.getFormatted('magnification') ?? '—'} />
          <Readout label="Image height" value={sim.probes.getFormatted('imageHeight') ?? '—'} />
        </Panel>
      </div>
    </div>
  );
}
