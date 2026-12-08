import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent as ReactMouseEvent } from 'react';
import { AlertCircle, ChevronDown, X } from 'lucide-react';
import { FieldShell } from './FieldShell';

export interface SelectOption {
  id: string;
  name: string;
}

export interface SelectFieldProps {
  label: string;
  /** Renders the label for screen readers only. */
  labelHidden?: boolean;
  value: string;
  onChange: (id: string) => void;
  options: readonly SelectOption[] | SelectOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  hint?: string;
  /** Enables an inline clear 'x' button when a value is selected */
  clearable?: boolean;
  /** Message shown when the option list is empty (e.g. "Select a state first"). */
  emptyMessage?: string;
  /** Error state of the option loader itself (retryable). */
  loadError?: string | null;
  onRetry?: () => void;
  className?: string;
}

/**
 * Custom single-select built on the ARIA combobox + listbox pattern
 * (same pattern as Downshift's `useSelect`):
 *
 * - trigger is a `<button role="combobox">` with `aria-activedescendant`
 * - Arrow keys / Home / End move the active option, Enter selects
 * - Escape closes and returns focus to the trigger
 * - clicking outside closes the list
 * - the popup flips upward when there is not enough room below
 */
export function SelectField({
  label,
  labelHidden,
  value,
  onChange,
  options,
  placeholder = 'Select option',
  required,
  disabled = false,
  loading = false,
  error,
  hint,
  emptyMessage = 'No options available',
  loadError = null,
  onRetry,
  className,
  clearable = false,
}: SelectFieldProps) {
  const reactId = useId();
  const listboxId = `${reactId}-listbox`;
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  // Mirrors activeIndex so same-tick key sequences (e.g. rapid ArrowDown+Enter)
  // never act on a stale value.
  const activeIndexRef = useRef(0);
  const setActive = (index: number) => {
    activeIndexRef.current = index;
    setActiveIndex(index);
  };
  // Measured placement; `undefined` means "measure on next open".
  const [placement, setPlacement] = useState<'bottom' | 'top' | undefined>(undefined);

  const selected = options.find((option) => option.id === value);
  const interactive = !disabled && !loading && !loadError;
  const isOpen = open && interactive;
  // Until a measurement lands, assume the list opens below the trigger.
  const flipped = placement === 'top';
  const loadErrorId = `${reactId}-load-error`;

  // Close when clicking/tapping outside the control.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  // Keep the active option visible while navigating with the keyboard.
  useEffect(() => {
    if (!isOpen) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeIndex]);

  // Position the popup above the trigger only when there isn't enough room
  // below it. Measured one frame after opening, so the call happens in a
  // callback (not synchronously in the effect body).
  useLayoutEffect(() => {
    if (!isOpen) return;

    const frame = window.requestAnimationFrame(() => {
      const trigger = triggerRef.current;
      const list = listRef.current;
      if (!trigger || !list) return;

      const rect = trigger.getBoundingClientRect();
      const listHeight = Math.min(list.scrollHeight, 248);
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const next = spaceBelow < listHeight + 8 && spaceAbove > spaceBelow ? 'top' : 'bottom';

      setPlacement((current) => (current === next ? current : next));
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, options.length]);

  const openList = (index?: number) => {
    if (!interactive) return;
    setActive(index ?? Math.max(0, options.findIndex((option) => option.id === value)));
    setOpen(true);
  };

  const selectAt = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.id);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openList();
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActive(Math.min(options.length - 1, activeIndexRef.current + 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActive(Math.max(0, activeIndexRef.current - 1));
        break;
      case 'Home':
        event.preventDefault();
        setActive(0);
        break;
      case 'End':
        event.preventDefault();
        setActive(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        selectAt(activeIndexRef.current);
        break;
      case 'Escape':
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  const handleOptionMouseDown = (event: ReactMouseEvent<HTMLLIElement>, index: number) => {
    // Keep focus on the trigger so the list can close without stealing focus.
    event.preventDefault();
    selectAt(index);
  };

  const endContent = (
    <span className="select-trigger__end">
      {clearable && selected && interactive ? (
        <span
          role="button"
          tabIndex={0}
          className="select-trigger__clear"
          title={`Clear ${label}`}
          aria-label={`Clear ${label}`}
          onClick={(e) => {
            e.stopPropagation();
            onChange('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              onChange('');
            }
          }}
        >
          <X size={13} aria-hidden="true" />
        </span>
      ) : null}
      {loading ? (
        <span className="select-trigger__spinner" aria-hidden="true" />
      ) : null}
      <ChevronDown size={16} data-chevron aria-hidden="true" />
    </span>
  );

  return (
    <FieldShell
      label={label}
      labelHidden={labelHidden}
      required={required}
      error={error}
      hint={hint}
      className={className}
    >
      {({ id, describedBy }) => (
        <div className="select" ref={rootRef}>
          <button
            id={id}
            ref={triggerRef}
            type="button"
            role="combobox"
            className="select-trigger"
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-controls={listboxId}
            aria-activedescendant={isOpen && options.length > 0 ? `${reactId}-opt-${activeIndex}` : undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              [
                describedBy,
                loadError && !isOpen ? loadErrorId : '',
              ]
                .filter(Boolean)
                .join(' ') || undefined
            }
            aria-required={required || undefined}
            disabled={disabled}
            onClick={() => (isOpen ? setOpen(false) : openList())}
            onKeyDown={handleTriggerKeyDown}
          >
            <span
              className={`select-trigger__value${selected ? '' : ' is-placeholder'}`}
            >
              {selected ? selected.name : placeholder}
            </span>
            {endContent}
          </button>

          {isOpen ? (
            <ul className={`select-popover${flipped ? ' is-up' : ''}`} role="listbox" id={listboxId} ref={listRef} aria-label={label}>
              {options.length === 0 ? (
                <li
                  className="select-message"
                  role="option"
                  aria-selected={false}
                  aria-disabled="true"
                >
                  {emptyMessage}
                </li>
              ) : (
                options.map((option, index) => {
                  const isSelected = option.id === value;
                  const isActive = index === activeIndex;
                  return (
                    <li
                      key={option.id}
                      id={`${reactId}-opt-${index}`}
                      role="option"
                      aria-selected={isSelected}
                      data-active={isActive || undefined}
                      className={`select-option${isActive ? ' is-active' : ''}`}
                      onMouseDown={(event) => handleOptionMouseDown(event, index)}
                      onMouseEnter={() => setActive(index)}
                    >
                      <span>{option.name}</span>
                      {isSelected ? (
                        <span aria-hidden="true">✓</span>
                      ) : null}
                    </li>
                  );
                })
              )}
            </ul>
          ) : null}

          {loadError && !isOpen ? (
            <p className="field__error" id={loadErrorId}>
              <AlertCircle size={14} aria-hidden="true" />
              <span>{loadError}</span>
              {onRetry ? (
                <button type="button" className="link-button" onClick={onRetry}>
                  Retry
                </button>
              ) : null}
            </p>
          ) : null}
        </div>
      )}
    </FieldShell>
  );
}
