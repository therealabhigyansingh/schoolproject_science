import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { EyeBenchConfig } from './config.js';
import { EYE_STAGE, EyeBenchSim } from './EyeBenchSim.js';

export interface EyeBenchViewProps {
  config: EyeBenchConfig;
}

/**
 * The reusable view half of the eye bench template. A catalog entry names a
 * condition; this component (eye + rays + controls + readouts) is shared.
 */
export function EyeBenchView({ config }: EyeBenchViewProps) {
  const sim = useMemo(() => new EyeBenchSim(config), [config]);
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
          <SceneStage ref={stageRef} viewBox={[0, 0, EYE_STAGE.viewBoxWidth, EYE_STAGE.viewBoxHeight]} ariaLabel={sim.describeState()} />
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
          <Readout label="Sharp image?" value={sim.probes.getFormatted('focused') ?? '—'} />
          <Readout label="Blur on the retina" value={sim.probes.getFormatted('blur') ?? '—'} unit="mm" />
          <Readout label="Focus misses the retina by" value={sim.probes.getFormatted('focusError') ?? '—'} unit="mm" />
          <Readout label="Power needed" value={sim.probes.getFormatted('requiredPower') ?? '—'} unit="D" />
          <Readout label="Power available" value={sim.probes.getFormatted('availablePower') ?? '—'} unit="D" />
          {/* How hard the ciliary muscles are working — the number behind the
              lens visibly changing shape on the diagram. */}
          <Readout label="Accommodation in use" value={sim.probes.getFormatted('accommodation') ?? '—'} unit="D" />
        </Panel>
      </div>
    </div>
  );
}
