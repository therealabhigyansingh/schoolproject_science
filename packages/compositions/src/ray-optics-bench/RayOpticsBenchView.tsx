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
    // align-items:'start' is deliberate: without it, grid's default
    // align-items:stretch forces both columns to the SAME height (the
    // taller one's), which then squeezes whichever column has less natural
    // content shorter than what it needs — its content overflows the
    // shrunk box and collides with whatever sits below it. 'start' lets
    // each column size to its own content independently; if that makes the
    // page taller than the viewport, app-shell__main's overflow:auto
    // scrolls it, which is what we want instead of an overlap.
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', alignItems: 'start' }}>
      <Panel title={config.title}>
        {/* A DEFINITE height, not flex:1/min-height. SceneStage's root is
            height:100% with both its children position:absolute, so it has no
            in-flow content of its own — against an auto-height parent that
            100% resolves to auto, the stage collapses to zero and the diagram
            disappears. The SVG preserves its own aspect ratio inside this box. */}
        <div style={{ height: 420 }}>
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
