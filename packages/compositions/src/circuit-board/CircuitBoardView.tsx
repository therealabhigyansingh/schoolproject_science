import { SceneStage, type SceneStageHandle, useLiveReadouts, useSimulationLoop } from '@sci/kernel/react';
import { Panel, ParamControls, PlaybackControls, Readout } from '@sci/ui';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import { CIRCUIT_STAGE, CircuitBoardSim } from './CircuitBoardSim.js';
import type { CircuitBoardConfig } from './config.js';

export interface CircuitBoardViewProps {
  config: CircuitBoardConfig;
}

/**
 * The reusable view half of the circuit board template (PLAN.md §6.3). A
 * catalog entry using this template supplies only a config object describing
 * the network — this component (schematic + controls + readouts) is shared by
 * every one of them.
 */
export function CircuitBoardView({ config }: CircuitBoardViewProps) {
  const sim = useMemo(() => new CircuitBoardSim(config), [config]);
  const stageRef = useRef<SceneStageHandle | null>(null);
  const controls = useSimulationLoop(sim, stageRef, { autoplay: true });

  // Readouts recompute every frame as sliders move; without this they would
  // only refresh on a param change and lag the schematic.
  useLiveReadouts();

  useSyncExternalStore(
    (onChange) => sim.params.subscribe(onChange),
    () => sim.params.getAll(),
  );

  const extraReadouts = config.readouts ?? [];

  return (
    // align-items:'start' — see the equivalent comment in RayOpticsBenchView.
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', alignItems: 'start' }}>
      <Panel title={config.title}>
        {/* A DEFINITE height — SceneStage collapses to zero against an auto-height parent. */}
        <div style={{ height: 340 }}>
          <SceneStage
            ref={stageRef}
            viewBox={[0, 0, CIRCUIT_STAGE.viewBoxWidth, CIRCUIT_STAGE.viewBoxHeight]}
            ariaLabel={sim.describeState()}
          />
        </div>
        <PlaybackControls controls={controls} />
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{sim.describeState()}</p>
        {config.hint ? <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>{config.hint}</p> : null}
      </Panel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Panel title="Circuit">
          <ParamControls controller={sim.params} />
        </Panel>
        <Panel title="Readouts">
          <Readout label="Current" value={sim.probes.getFormatted('current') ?? '0.000'} unit="A" />
          <Readout label="Total resistance" value={sim.probes.getFormatted('resistance') ?? '0.00'} unit="Ω" />
          <Readout label="Terminal voltage" value={sim.probes.getFormatted('terminalVoltage') ?? '0.00'} unit="V" />
          {extraReadouts.map((readout) => (
            <Readout
              key={`${readout.nodeId}:${readout.quantity}`}
              label={readout.label}
              value={sim.probes.getFormatted(`${readout.nodeId}:${readout.quantity}`) ?? '—'}
              unit={readout.quantity === 'current' ? 'A' : readout.quantity === 'voltage' ? 'V' : readout.quantity === 'power' ? 'W' : 'Ω'}
            />
          ))}
        </Panel>
      </div>
    </div>
  );
}
