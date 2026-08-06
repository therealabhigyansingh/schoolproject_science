import { ROOM_TEMPERATURE_C } from '@sci/engine-chemistry';
import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Button, Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { ReactionVesselBenchConfig } from './config.js';
import { STAGE } from './geometry.js';
import { ReactionVesselBenchSim } from './ReactionVesselBenchSim.js';

export interface ReactionVesselBenchViewProps {
  config: ReactionVesselBenchConfig;
}

/**
 * The squeaky pop of hydrogen burning at the mouth of a tube.
 *
 * Synthesised rather than shipped as an audio file — no asset to load, and the
 * shape of the sound is the interesting part anyway. A pop is a *transient*:
 * almost all of it is in the first few milliseconds. So it is a burst of noise
 * through a band-pass filter that sweeps sharply downwards, over a short pitched
 * thump for the body of it. A tone that slides from one pitch to another over a
 * fifth of a second is a squeal, which is not the same sound at all.
 *
 * Everything is wrapped, because there is no AudioContext in a test environment
 * and a browser that blocks audio must not take the simulation down with it —
 * the visible burst carries the demonstration on its own.
 */
function playPop(ctx: AudioContext | null): void {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.16;

    // A short buffer of noise. Filled from a fixed generator rather than
    // Math.random, so the sound is the same one every time — this is a named
    // observation in the syllabus, not an ambience.
    const frames = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 0x9e3779b9;
    for (let i = 0; i < frames; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      samples[i] = (seed / 0xffffffff) * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // The sweep is what makes it a pop rather than a hiss: the bright edge
    // collapses to nothing almost immediately.
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.6;
    band.frequency.setValueAtTime(2600, now);
    band.frequency.exponentialRampToValueAtTime(380, now + 0.09);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.5, now + 0.004);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    // The body underneath it, so it lands rather than just hisses.
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(420, now);
    thump.frequency.exponentialRampToValueAtTime(110, now + 0.07);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.3, now + 0.006);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    noise.connect(band).connect(noiseGain).connect(ctx.destination);
    thump.connect(thumpGain).connect(ctx.destination);
    noise.start(now);
    thump.start(now);
    thump.stop(now + duration);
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

  // Opened on the click that brings the splint in, because browsers will not
  // let a page make a sound until the user has asked it to.
  const audio = useRef<AudioContext | null>(null);
  const openAudio = (): AudioContext | null => {
    try {
      const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
      if (!Ctor) return null;
      audio.current ??= new Ctor();
      void audio.current.resume?.();
      return audio.current;
    } catch {
      return null;
    }
  };

  // The pop no longer happens on the click: a splint can be held at a tube
  // that is not reacting yet and pop later, when it is. So the sound follows
  // the sim's own count rather than the gesture that started it.
  const heardPops = useRef(0);
  useEffect(() => {
    if (sim.popCount === heardPops.current) return;
    heardPops.current = sim.popCount;
    playPop(audio.current);
  });

  const temperature = sim.probes.getFormatted('temperature') ?? `${ROOM_TEMPERATURE_C.toFixed(1)}`;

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
                openAudio();
                sim.popTest();
              }}
            >
              {sim.splintIsHeld ? 'Take the splint away' : 'Hold a lit splint to the mouth'}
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
          {/* No unit on "Not measured" — a ribbon burning in tongs has no
              mixture whose temperature there is to take. */}
          {temperature === 'Not measured' ? (
            <Readout label="Temperature" value={temperature} />
          ) : (
            <Readout label="Temperature" value={temperature} unit="°C" />
          )}
          <Readout label="Reaction progress" value={sim.probes.getFormatted('reactionProgress') ?? '0'} unit="%" />
          <Readout label="Limiting reagent" value={sim.probes.getFormatted('limitingReagent') ?? 'Not yet mixed'} />
        </Panel>
      </div>
    </div>
  );
}
