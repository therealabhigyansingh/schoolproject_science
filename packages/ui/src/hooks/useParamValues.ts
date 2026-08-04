import type { ParamController, ParamSchema, ParamValues } from '@sci/kernel';
import { useSyncExternalStore } from 'react';

/**
 * Subscribes a React component to a `ParamController`'s live values. This is
 * the only supported way UI code reads parameter state — it never reads
 * `controller.getAll()` directly in render, so it stays correctly in sync
 * across every control that shares the same controller instance.
 */
export function useParamValues<S extends ParamSchema>(controller: ParamController<S>): ParamValues<S> {
  return useSyncExternalStore(
    (onChange) => controller.subscribe(onChange),
    () => controller.getAll(),
  );
}
