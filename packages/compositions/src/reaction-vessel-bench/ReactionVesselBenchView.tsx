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
 * The squeaky pop of hydrogen burning at the mouth of a tube.
 *
 * Synthesised rather than shipped as an audio file: it is a short descending
 * squeal over a burst of noise, which is a few lines of Web Audio and no
 * asset to load. Everything is wrapped because there is no AudioContext in a
 * test environment, and a browser that blocks audio must not take the
 * simulation down with it — the visible burst carries the demonstration on
 * its own.
 */
function playSqueakyPop(): void {
  try {
    const Ctor = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const now = ctx.currentTime;

    const squeal = ctx.createOscillator();
    squeal.type = 'sawtooth';
    squeal.frequency.setValueAtTime(1500, now);
    squeal.frequency.exponentialRampToValueAtTime(320, now + 0.16);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    squeal.connect(gain).connect(ctx.destination);
    squeal.start(now);
    squeal.stop(now + 0.22);
    squeal.onended = () => void ctx.close();
  } catch {
    // No audio available. The burst and the caption still show the pop.
  }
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
          {sim.evolvesHydrogen ? (
            <Button
              onClick={() => {
                sim.popTest();
                // The squeaky pop is the observation this test *is*, so it
                // makes the sound. Driven from a click, which is the gesture
                // browsers require before audio may play at all.
                if (sim.justPopped) playSqueakyPop();
              }}
            >
              Hold a lit splint to the mouth
            </Button>
          ) : null}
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
