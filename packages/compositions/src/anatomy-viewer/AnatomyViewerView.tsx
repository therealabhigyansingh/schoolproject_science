import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout, SimCaption } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { AnatomyViewerConfig } from './config.js';
import { AnatomyViewerSim, STAGE_WIDTH } from './AnatomyViewerSim.js';
import { plateById } from './plates.js';

export interface AnatomyViewerViewProps {
  config: AnatomyViewerConfig;
}

/**
 * The reusable view half of the anatomy viewer. A catalog entry names a plate
 * and lists its parts; this component (drawing + labels + controls + the note
 * on the part in focus) is shared by every one of them.
 *
 * There are no playback controls: nothing here advances with time, and a Play
 * button that does nothing is worse than no button. What a teacher steps
 * through is the parts, so that is what the controls offer.
 */
export function AnatomyViewerView({ config }: AnatomyViewerViewProps) {
  const sim = useMemo(() => new AnatomyViewerSim(config), [config]);
  const stageRef = useRef<SceneStageHandle | null>(null);
  const controls = useSimulationLoop(sim, stageRef, { autoplay: true });

  useLiveReadouts();

  useSyncExternalStore(
    (onChange) => sim.params.subscribe(onChange),
    () => sim.params.getAll(),
  );

  const plate = plateById(config.plate);

  return (
    // align-items:'start' — see the equivalent comment in RayOpticsBenchView.
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', alignItems: 'start' }}>
      <Panel title={config.title}>
        {/*
         * Shaped to the stage's own aspect ratio rather than given a fixed
         * height, for two reasons. It makes the diagram as large as the panel
         * allows, which is the whole content of this page — there are no ray
         * traces or meters beside it competing for the room. And it leaves the
         * SVG no letterbox: an `<svg>` clips at its viewport, not at its
         * viewBox, so on a cropped plate the parts meant to be cropped away
         * would otherwise paint into the empty bars either side.
         */}
        <div
          style={{
            width: '100%',
            maxWidth: (620 * STAGE_WIDTH) / sim.stageHeight,
            aspectRatio: `${STAGE_WIDTH} / ${sim.stageHeight}`,
            margin: '0 auto',
          }}
        >
          <SceneStage ref={stageRef} viewBox={[0, 0, STAGE_WIDTH, sim.stageHeight]} ariaLabel={sim.describeState()} />
        </div>
        {/* Only where something actually moves. On a still diagram a transport
            would be a button that appears to do something and does not. */}
        {sim.animated ? <PlaybackControls controls={controls} /> : null}
        <SimCaption state={sim.describeState()} hints={[config.hint]} />
        <p style={{ margin: 'var(--space-2) 0 0', fontSize: 12, color: 'var(--text-tertiary)' }}>Diagram: {plate.credit}</p>
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Panel title="Setup">
          <ParamControls controller={sim.params} />
        </Panel>
        <Panel title="This part">
          <Readout label="Showing" value={sim.probes.getFormatted('focused') ?? '—'} />
          <Readout label="Parts on this diagram" value={sim.probes.getFormatted('partCount') ?? '—'} />
          {/* The sentence a teacher reads out. It is the whole point of the
              entry, so it gets room rather than a tooltip. */}
          <p style={{ margin: 'var(--space-3) 0 0', fontSize: 14, lineHeight: 1.6, color: 'var(--text-secondary)' }}>{noteFor(sim)}</p>
        </Panel>
      </div>
    </div>
  );
}

function noteFor(sim: AnatomyViewerSim): string {
  const focused = sim.focusedPart;
  if (focused) return focused.note;
  return 'Every label is showing. Switch to “one part at a time” to take the class through them in order.';
}
