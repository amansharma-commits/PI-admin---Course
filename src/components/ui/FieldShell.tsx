import { useId } from 'react';
import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

export interface FieldShellProps {
  label: string;
  /** Renders the label for screen readers only (control keeps its accessible name). */
  labelHidden?: boolean;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  /** Receives the generated id plus the aria-describedby value to wire up. */
  children: (props: { id: string; describedBy: string | undefined }) => ReactNode;
}

/**
 * Shared label / hint / error chrome for every form control.
 * Errors are announced with an icon + text (never colour alone) and are linked
 * to the control through `aria-describedby`.
 */
export function FieldShell({
  label,
  labelHidden,
  required,
  error,
  hint,
  className,
  children,
}: FieldShellProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;

  return (
    <div className={['field', error ? 'has-error' : '', className].filter(Boolean).join(' ')}>
      <label
        className={labelHidden ? 'field__label sr-only' : 'field__label'}
        htmlFor={id}
      >
        {label}
        {required ? (
          <span className="field__required" aria-hidden="true">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </label>

      {children({ id, describedBy })}

      {hint ? (
        <p className="field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}

      {error ? (
        <p className="field__error" id={errorId}>
          <AlertCircle size={14} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
