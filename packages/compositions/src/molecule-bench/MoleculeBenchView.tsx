import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { MoleculeBenchConfig } from './config.js';
import { MOLECULE_STAGE, MoleculeBenchSim } from './MoleculeBenchSim.js';

export interface MoleculeBenchViewProps {
  config: MoleculeBenchConfig;
}

/**
 * The reusable view half of the molecule bench. A catalog entry supplies the
 * skeletons and which controls to expose; the drawing, the fitting and the
 * readouts are shared.
 */
export function MoleculeBenchView({ config }: MoleculeBenchViewProps) {
  const sim = useMemo(() => new MoleculeBenchSim(config), [config]);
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
          <SceneStage ref={stageRef} viewBox={[0, 0, MOLECULE_STAGE.viewBoxWidth, MOLECULE_STAGE.viewBoxHeight]} ariaLabel={sim.describeState()} />
        </div>
        <PlaybackControls controls={controls} />
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{sim.describeState()}</p>
        {sim.note ? <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>{sim.note}</p> : null}
        {config.hint ? <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>{config.hint}</p> : null}
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Panel title="Build it">
          <ParamControls controller={sim.params} />
        </Panel>
        <Panel title="Readouts">
          <Readout label="Molecular formula" value={sim.probes.getFormatted('formula') ?? '—'} />
          <Readout label="Saturated?" value={sim.probes.getFormatted('saturation') ?? '—'} />
          <Readout label="Atoms" value={sim.probes.getFormatted('atomCount') ?? '—'} />
          <Readout label="Bonds" value={sim.probes.getFormatted('bondCount') ?? '—'} />
        </Panel>
      </div>
    </div>
  );
}
