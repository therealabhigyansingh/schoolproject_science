import './Select.css';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SelectProps<T extends string = string> {
  label: string;
  options: readonly SelectOption<T>[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
}

export function Select<T extends string = string>({ label, options, value, disabled, onChange }: SelectProps<T>) {
  return (
    <div className="sci-select">
      <label className="sci-select__label" htmlFor={`select-${label}`}>
        {label}
      </label>
      <select
        id={`select-${label}`}
        className="sci-select__control"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
