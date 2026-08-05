import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { FieldViewerConfig } from './config.js';
import { FIELD_STAGE, FieldViewerSim } from './FieldViewerSim.js';

export interface FieldViewerViewProps {
  config: FieldViewerConfig;
}

/**
 * The reusable view half of the field viewer template (PLAN.md §6.4). A
 * catalog entry names a source; this component (field diagram + compass +
 * controls + readouts) is shared by every one of them.
 */
export function FieldViewerView({ config }: FieldViewerViewProps) {
  const sim = useMemo(() => new FieldViewerSim(config), [config]);
  const stageRef = useRef<SceneStageHandle | null>(null);
  const controls = useSimulationLoop(sim, stageRef, { autoplay: true });

  // The needle eases into place over ~a second; without this the readout would
  // sit on its pre-move value until something else re-rendered.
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
        <div style={{ height: 320 }}>
          <SceneStage
            ref={stageRef}
            viewBox={[0, 0, FIELD_STAGE.viewBoxWidth, FIELD_STAGE.viewBoxHeight]}
            ariaLabel={sim.describeState()}
          />
        </div>
        <PlaybackControls controls={controls} />
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{sim.describeState()}</p>
        {config.hint ? <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>{config.hint}</p> : null}
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Panel title="Source">
          <ParamControls controller={sim.params} />
        </Panel>
        <Panel title="Readouts">
          <Readout label="Needle direction" value={sim.probes.getFormatted('compassAngle') ?? '—'} unit="°" />
          <Readout label="Relative field strength" value={sim.probes.getFormatted('fieldStrength') ?? '0'} />
        </Panel>
      </div>
    </div>
  );
}
