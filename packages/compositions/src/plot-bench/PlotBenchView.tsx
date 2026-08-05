import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { PlotBenchConfig } from './config.js';
import { PLOT_STAGE, PlotBenchSim } from './PlotBenchSim.js';

export interface PlotBenchViewProps {
  config: PlotBenchConfig;
}

/**
 * The reusable view half of the plot bench template. A catalog entry supplies
 * axes, curves and readouts; this component is shared by all of them.
 */
export function PlotBenchView({ config }: PlotBenchViewProps) {
  const sim = useMemo(() => new PlotBenchSim(config), [config]);
  const stageRef = useRef<SceneStageHandle | null>(null);
  const controls = useSimulationLoop(sim, stageRef, { autoplay: true });

  useLiveReadouts();

  useSyncExternalStore(
    (onChange) => sim.params.subscribe(onChange),
    () => sim.params.getAll(),
  );

  return (
    // align-items:'start' — see the equivalent comment in RayOpticsBenchView.
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', alignItems: 'start' }}>
      <Panel title={config.title}>
        {/* A DEFINITE height — SceneStage collapses to zero against an auto-height parent. */}
        <div style={{ height: 340 }}>
          <SceneStage ref={stageRef} viewBox={[0, 0, PLOT_STAGE.viewBoxWidth, PLOT_STAGE.viewBoxHeight]} ariaLabel={sim.describeState()} />
        </div>
        <PlaybackControls controls={controls} />
        {config.hint ? <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>{config.hint}</p> : null}
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Panel title="Values">
          <ParamControls controller={sim.params} />
        </Panel>
        {(config.readouts ?? []).length > 0 ? (
          <Panel title="Readouts">
            {(config.readouts ?? []).map((readout) => (
              <Readout key={readout.id} label={readout.label} value={sim.probes.getFormatted(readout.id) ?? '—'} unit={readout.unit} />
            ))}
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
