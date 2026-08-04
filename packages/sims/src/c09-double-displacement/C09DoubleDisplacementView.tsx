import { SceneStage, type SceneStageHandle, useSimulationLoop } from '@sci/kernel/react';
import { Button, Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import { BEAKER } from './geometry.js';
import { manifest } from './manifest.js';
import { DoubleDisplacementSim } from './DoubleDisplacementSim.js';

function useReadoutRefresh(sim: DoubleDisplacementSim): void {
  useSyncExternalStore(
    (onChange) => sim.params.subscribe(onChange),
    () => sim.params.getAll(),
  );
}

export function C09DoubleDisplacementView() {
  const sim = useMemo(() => new DoubleDisplacementSim(), []);
  const stageRef = useRef<SceneStageHandle | null>(null);
  const controls = useSimulationLoop(sim, stageRef, { autoplay: true });
  useReadoutRefresh(sim);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', padding: 'var(--space-6)', height: '100%' }}>
      <Panel title={manifest.title}>
        <div style={{ flex: 1, minHeight: 420 }}>
          <SceneStage ref={stageRef} viewBox={[0, 0, BEAKER.viewBoxWidth, BEAKER.viewBoxHeight]} ariaLabel={sim.describeState()} />
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button variant="primary" onClick={() => sim.mix()}>
            Mix reagents
          </Button>
          <PlaybackControls controls={controls} />
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{sim.describeState()}</p>
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Panel title="Reagents">
          <ParamControls controller={sim.params} />
        </Panel>
        <Panel title="Readouts">
          <Readout label="Precipitate formed" value={sim.probes.getFormatted('precipitateMassG') ?? '0.00'} unit="g" />
          <Readout label="Limiting reagent" value={sim.probes.getFormatted('limitingReagent') ?? 'Not yet mixed'} />
        </Panel>
      </div>
    </div>
  );
}
