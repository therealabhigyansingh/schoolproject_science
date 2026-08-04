import type { ParamController, ParamSchema } from '@sci/kernel';
import { useParamValues } from '../hooks/useParamValues.js';
import { Select } from './Select.js';
import { Slider } from './Slider.js';
import { Toggle } from './Toggle.js';

export interface ParamControlsProps<S extends ParamSchema> {
  controller: ParamController<S>;
  /** Restrict rendering to a subset of keys, e.g. to split a schema across multiple panel sections. */
  keys?: readonly (keyof S)[];
}

/**
 * Renders a full control panel from nothing but a `ParamController` (PLAN.md
 * §4.4) — one `<Slider>`/`<Select>`/`<Toggle>` per declared parameter, wired
 * to live-update on drag and commit undo history on release. No simulation
 * should ever build its own control panel; this component is why.
 */
export function ParamControls<S extends ParamSchema>({ controller, keys }: ParamControlsProps<S>) {
  const values = useParamValues(controller);
  const paramKeys = (keys ?? (Object.keys(controller.schema) as (keyof S)[])) as (keyof S & string)[];

  return (
    <div className="sci-param-controls" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {paramKeys.map((key) => {
        const spec = controller.schema[key];
        if (!spec) return null;
        const locked = controller.isLocked(key);

        if (spec.kind === 'number') {
          return (
            <Slider
              key={key}
              label={spec.label}
              unit={spec.unit}
              min={spec.min}
              max={spec.max}
              step={spec.step}
              value={values[key] as number}
              disabled={locked}
              onChange={(v) => controller.set(key, v as never)}
              onCommit={() => controller.commit()}
            />
          );
        }

        if (spec.kind === 'select') {
          return (
            <Select
              key={key}
              label={spec.label}
              options={spec.options}
              value={values[key] as string}
              disabled={locked}
              onChange={(v) => {
                controller.set(key, v as never);
                controller.commit();
              }}
            />
          );
        }

        return (
          <Toggle
            key={key}
            label={spec.label}
            checked={values[key] as boolean}
            disabled={locked}
            onChange={(v) => {
              controller.set(key, v as never);
              controller.commit();
            }}
          />
        );
      })}
    </div>
  );
}
