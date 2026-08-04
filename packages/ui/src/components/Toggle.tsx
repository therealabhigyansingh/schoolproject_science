import './Toggle.css';

export interface ToggleProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ label, checked, disabled, onChange }: ToggleProps) {
  return (
    <div className="sci-toggle">
      <span className="sci-toggle__label" id={`toggle-label-${label}`}>
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`toggle-label-${label}`}
        className="sci-toggle__switch"
        data-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="sci-toggle__thumb" />
      </button>
    </div>
  );
}
