import { SceneStage, type SceneStageHandle, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import { BENCH } from './geometry.js';
import { manifest } from './manifest.js';
import { ConcaveMirrorSim } from './ConcaveMirrorSim.js';

/**
 * Re-renders the readout labels (plain React text, not the scene graph)
 * whenever a parameter changes. The scene itself is refreshed by the
 * running sim loop within one frame regardless — this hook only exists so
 * the small text readouts under the diagram don't lag a param change.
 */
function useReadoutRefresh(sim: ConcaveMirrorSim): void {
  useSyncExternalStore(
    (onChange) => sim.params.subscribe(onChange),
    () => sim.params.getAll(),
  );
}

export function P02ConcaveMirrorView() {
  const sim = useMemo(() => new ConcaveMirrorSim(), []);
  const stageRef = useRef<SceneStageHandle | null>(null);
  const controls = useSimulationLoop(sim, stageRef, { autoplay: true });
  useReadoutRefresh(sim);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', padding: 'var(--space-6)', height: '100%' }}>
      <Panel title={manifest.title}>
        <div style={{ flex: 1, minHeight: 420 }}>
          <SceneStage ref={stageRef} viewBox={[0, 0, BENCH.viewBoxWidth, BENCH.viewBoxHeight]} ariaLabel={sim.describeState()} />
        </div>
        <PlaybackControls controls={controls} />
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{sim.describeState()}</p>
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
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
