import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Button, Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { ReactionVesselBenchConfig } from './config.js';
import { STAGE } from './geometry.js';
import { ReactionVesselBenchSim } from './ReactionVesselBenchSim.js';

export interface ReactionVesselBenchViewProps {
  config: ReactionVesselBenchConfig;
}

/**
 * The reusable view half of the reaction/vessel bench template (PLAN.md
 * §6.2). A catalog entry using this template supplies only a config object
 * naming a `ReactionRegistry` entry — this component (vessel + controls +
 * readouts) is shared by every one of them.
 */
export function ReactionVesselBenchView({ config }: ReactionVesselBenchViewProps) {
  const sim = useMemo(() => new ReactionVesselBenchSim(config), [config]);
  const stageRef = useRef<SceneStageHandle | null>(null);
  const controls = useSimulationLoop(sim, stageRef, { autoplay: true });

  // The reaction animates over several seconds; without this the readouts and
  // the caption below would sit frozen at their mix-time values.
  useLiveReadouts();

  useSyncExternalStore(
    (onChange) => sim.params.subscribe(onChange),
    () => sim.params.getAll(),
  );

  return (
    // align-items:'start' is deliberate — see the equivalent comment in
    // RayOpticsBenchView.tsx. Without it, grid's default align-items:stretch
    // forces both columns to match heights, squeezing whichever has less
    // natural content shorter than it needs and causing its content to
    // overflow into whatever sits below it.
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', alignItems: 'start' }}>
      <Panel title={config.title}>
        {/* A DEFINITE height — see the equivalent comment in RayOpticsBenchView.
            SceneStage collapses to zero against an auto-height parent. */}
        <div style={{ height: 420 }}>
          <SceneStage ref={stageRef} viewBox={[0, 0, STAGE.viewBoxWidth, STAGE.viewBoxHeight]} ariaLabel={sim.describeState()} />
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button variant="primary" onClick={() => sim.mix()}>
            {sim.actionLabel}
          </Button>
          <PlaybackControls controls={controls} />
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{sim.describeState()}</p>
        {sim.conditionNote ? <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>{sim.conditionNote}</p> : null}
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Panel title="Reagents">
          <ParamControls controller={sim.params} />
        </Panel>
        <Panel title="Readouts">
          <Readout label="Temperature" value={sim.probes.getFormatted('temperature') ?? '25.0'} unit="°C" />
          <Readout label="Reaction progress" value={sim.probes.getFormatted('reactionProgress') ?? '0'} unit="%" />
          <Readout label="Limiting reagent" value={sim.probes.getFormatted('limitingReagent') ?? 'Not yet mixed'} />
        </Panel>
      </div>
    </div>
  );
}
