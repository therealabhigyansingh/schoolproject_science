import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { RefractionBenchConfig } from './config.js';
import { REFRACTION_STAGE, RefractionBenchSim } from './RefractionBenchSim.js';

export interface RefractionBenchViewProps {
  config: RefractionBenchConfig;
}

/** Readouts worth showing differ per scene — a slab has no deviation to speak of. */
function readoutsFor(scene: RefractionBenchConfig['scene']): { id: string; label: string; unit?: string }[] {
  switch (scene) {
    case 'interface':
      return [
        { id: 'refracted', label: 'Angle of refraction', unit: '°' },
        { id: 'critical', label: 'Critical angle', unit: '°' },
      ];
    case 'slab':
      return [
        { id: 'refracted', label: 'Angle of refraction', unit: '°' },
        { id: 'lateralShift', label: 'Lateral shift' },
        { id: 'deviation', label: 'Net deviation', unit: '°' },
      ];
    case 'apparent-depth':
      return [
        { id: 'apparentDepth', label: 'Apparent depth' },
        { id: 'refracted', label: 'Angle of refraction', unit: '°' },
      ];
    default:
      return [
        { id: 'deviation', label: 'Angle of deviation', unit: '°' },
        { id: 'refracted', label: 'Angle of refraction', unit: '°' },
      ];
  }
}

/**
 * The reusable view half of the refraction bench template. A catalog entry
 * names a scene; this component (diagram + controls + readouts) is shared.
 */
export function RefractionBenchView({ config }: RefractionBenchViewProps) {
  const sim = useMemo(() => new RefractionBenchSim(config), [config]);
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
        <div style={{ height: 320 }}>
          <SceneStage
            ref={stageRef}
            viewBox={[0, 0, REFRACTION_STAGE.viewBoxWidth, REFRACTION_STAGE.viewBoxHeight]}
            ariaLabel={sim.describeState()}
          />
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
          {readoutsFor(config.scene).map((readout) => (
            <Readout key={readout.id} label={readout.label} value={sim.probes.getFormatted(readout.id) ?? '—'} unit={readout.unit} />
          ))}
        </Panel>
      </div>
    </div>
  );
}
