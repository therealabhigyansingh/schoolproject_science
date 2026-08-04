import './Readout.css';

export interface ReadoutProps {
  label: string;
  value: string;
  unit?: string;
}

/** A single labelled numeric readout — tabular numerals so live-updating digits never jitter (PLAN.md §8). */
export function Readout({ label, value, unit }: ReadoutProps) {
  return (
    <div className="sci-readout">
      <span className="sci-readout__label">{label}</span>
      <span className="sci-readout__value">
        {value}
        {unit ? ` ${unit}` : ''}
      </span>
    </div>
  );
}
