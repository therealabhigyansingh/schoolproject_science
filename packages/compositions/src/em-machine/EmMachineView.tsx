import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { EmMachineConfig } from './config.js';
import { EM_STAGE, EmMachineSim } from './EmMachineSim.js';

export interface EmMachineViewProps {
  config: EmMachineConfig;
}

/** Which readouts matter differs by machine: a motor has no induced emf to show. */
function readoutsFor(kind: EmMachineConfig['kind']): { id: string; label: string; unit?: string }[] {
  switch (kind) {
    case 'force-on-conductor':
      return [{ id: 'force', label: 'Force on the conductor', unit: 'N' }];
    case 'motor':
      return [
        { id: 'force', label: 'Force on each side', unit: 'N' },
        { id: 'torque', label: 'Turning effect' },
      ];
    default:
      return [{ id: 'emf', label: 'Induced emf', unit: 'V' }];
  }
}

/**
 * The reusable view half of the electromagnetic machine template. A catalog
 * entry names a kind; this component is shared by all of them.
 */
export function EmMachineView({ config }: EmMachineViewProps) {
  const sim = useMemo(() => new EmMachineSim(config), [config]);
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
        <div style={{ height: 360 }}>
          <SceneStage ref={stageRef} viewBox={[0, 0, EM_STAGE.viewBoxWidth, EM_STAGE.viewBoxHeight]} ariaLabel={sim.describeState()} />
        </div>
        <PlaybackControls controls={controls} />
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{sim.describeState()}</p>
        {config.hint ? <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>{config.hint}</p> : null}
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Panel title="Setup">
          <ParamControls controller={sim.params} />
        </Panel>
        <Panel title="Readouts">
          {readoutsFor(config.kind).map((readout) => (
            <Readout key={readout.id} label={readout.label} value={sim.probes.getFormatted(readout.id) ?? '—'} unit={readout.unit} />
          ))}
        </Panel>
      </div>
    </div>
  );
}
