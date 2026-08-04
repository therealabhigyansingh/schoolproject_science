import './Slider.css';

export interface SliderProps {
  label: string;
  unit?: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  disabled?: boolean;
  /** Fires continuously while dragging — pair with `onCommit` for undo-history semantics (PLAN.md §4.4). */
  onChange: (value: number) => void;
  /** Fires once the interaction settles (pointer-up / key-up). */
  onCommit?: () => void;
  formatValue?: (value: number) => string;
}

/**
 * The one and only slider component in the platform. Every T1/T2
 * simulation's numeric controls render through this — PLAN.md §4.4: "no
 * simulation ever hand-builds a slider."
 */
export function Slider({ label, unit, min, max, step, value, disabled, onChange, onCommit, formatValue }: SliderProps) {
  const fillPercent = ((value - min) / (max - min || 1)) * 100;
  const displayValue = formatValue ? formatValue(value) : value.toString();

  return (
    <div className="sci-slider">
      <div className="sci-slider__row">
        <label className="sci-slider__label" htmlFor={`slider-${label}`}>
          {label}
        </label>
        <span className="sci-slider__value">
          {displayValue}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>
      <input
        id={`slider-${label}`}
        className="sci-slider__track"
        type="range"
        min={min}
        max={max}
        step={step ?? 'any'}
        value={value}
        disabled={disabled}
        style={{ ['--sci-slider-fill' as string]: `${fillPercent}%` }}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
      />
    </div>
  );
}
