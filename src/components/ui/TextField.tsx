import type { ChangeEvent } from 'react';
import { FieldShell } from './FieldShell';

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  inputMode?: 'text' | 'numeric' | 'tel' | 'email';
  autoComplete?: string;
  maxLength?: number;
  onBlur?: () => void;
  className?: string;
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  required,
  disabled,
  inputMode,
  autoComplete,
  maxLength,
  onBlur,
  className,
}: TextFieldProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value);

  return (
    <FieldShell label={label} required={required} error={error} hint={hint} className={className}>
      {({ id, describedBy }) => (
        <input
          id={id}
          type="text"
          className={`text-input${error ? ' is-invalid' : ''}`}
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          inputMode={inputMode}
          autoComplete={autoComplete}
          maxLength={maxLength}
          onBlur={() => onBlur?.()}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
      )}
    </FieldShell>
  );
}
