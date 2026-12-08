import { useId, useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { FieldShell } from '../../ui/FieldShell';

/* --- Toggle (switch) --------------------------------------------------------- */

export interface ToggleProps {
  label: string;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function Toggle({ label, description, checked, onChange, disabled, compact }: ToggleProps) {
  const id = useId();
  const descriptionId = `${id}-desc`;
  return (
    <div className={`cm-toggle${compact ? ' cm-toggle--compact' : ''}${disabled ? ' is-disabled' : ''}`}>
      <div className="cm-toggle__text">
        <label className="cm-toggle__label" htmlFor={id}>
          {label}
        </label>
        {description ? (
          <p className="cm-toggle__description" id={descriptionId}>
            {description}
          </p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? descriptionId : undefined}
        className="cm-switch"
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="cm-switch__thumb" aria-hidden="true" />
      </button>
    </div>
  );
}

/* --- Checkbox ------------------------------------------------------------------- */

export function Checkbox({
  label,
  checked,
  onChange,
  description,
  disabled,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label className={`cm-check${disabled ? ' is-disabled' : ''}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>
        <span className="cm-check__label">{label}</span>
        {description ? <span className="cm-check__description">{description}</span> : null}
      </span>
    </label>
  );
}

/* --- Textarea ------------------------------------------------------------------- */

export interface TextAreaFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  rows?: number;
  maxLength?: number;
  className?: string;
}

export function TextAreaField({ label, value, onChange, placeholder, error, hint, required, rows = 3, maxLength, className }: TextAreaFieldProps) {
  const counter = maxLength ? `${value.length}/${maxLength}` : undefined;
  return (
    <FieldShell label={label} required={required} error={error} hint={hint ?? counter} className={className}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          className={`text-input cm-textarea${error ? ' is-invalid' : ''}`}
          value={value}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value)}
        />
      )}
    </FieldShell>
  );
}

/* --- Number ---------------------------------------------------------------------- */

export interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  labelHidden?: boolean;
}

export function NumberField({ label, value, onChange, min, max, step = 1, suffix, error, hint, required, disabled, placeholder, className, labelHidden }: NumberFieldProps) {
  return (
    <FieldShell label={label} labelHidden={labelHidden} required={required} error={error} hint={hint} className={className}>
      {({ id, describedBy }) => (
        <div className={`cm-number${suffix ? ' has-suffix' : ''}`}>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            className={`text-input${error ? ' is-invalid' : ''}`}
            value={value ?? ''}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            placeholder={placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(event) => {
              const raw = event.target.value;
              onChange(raw === '' ? null : Number(raw));
            }}
          />
          {suffix ? <span className="cm-number__suffix" aria-hidden="true">{suffix}</span> : null}
        </div>
      )}
    </FieldShell>
  );
}

/* --- Date ------------------------------------------------------------------------ */

export function DateField({ label, value, onChange, error, hint, min }: { label: string; value: string; onChange: (value: string) => void; error?: string; hint?: string; min?: string }) {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {({ id, describedBy }) => (
        <input
          id={id}
          type="date"
          className={`text-input${error ? ' is-invalid' : ''}`}
          value={value}
          min={min}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FieldShell>
  );
}

/* --- Editable string list (objectives, outcomes, prerequisites…) ----------------- */

export interface ListEditorProps {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  addLabel: string;
  hint?: string;
  max?: number;
}

export function ListEditor({ label, items, onChange, placeholder, addLabel, hint, max = 12 }: ListEditorProps) {
  const [draft, setDraft] = useState('');
  const inputId = useId();

  const add = () => {
    const value = draft.trim();
    if (!value || items.length >= max) return;
    onChange([...items, value]);
    setDraft('');
  };

  return (
    <div className="field cm-list-editor">
      <label className="field__label" htmlFor={inputId}>
        {label}
      </label>
      {items.length > 0 ? (
        <ul className="cm-list-editor__items">
          {items.map((item, index) => (
            <li key={`${index}-${item}`} className="cm-list-editor__item">
              <span className="cm-list-editor__index" aria-hidden="true">
                {index + 1}
              </span>
              <input
                className="cm-list-editor__input"
                value={item}
                aria-label={`${label} ${index + 1}`}
                onChange={(event) => onChange(items.map((current, i) => (i === index ? event.target.value : current)))}
              />
              <button
                type="button"
                className="cm-icon-btn cm-icon-btn--sm"
                aria-label={`Remove "${item}"`}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="cm-list-editor__add">
        <input
          id={inputId}
          className="text-input"
          value={draft}
          placeholder={placeholder}
          disabled={items.length >= max}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn btn--secondary cm-btn-sm" onClick={add} disabled={!draft.trim() || items.length >= max}>
          <Plus size={15} aria-hidden="true" />
          <span>{addLabel}</span>
        </button>
      </div>
      {hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  );
}

/* --- Radio cards -------------------------------------------------------------------- */

export interface RadioCardOption<T extends string> {
  id: T;
  title: string;
  description?: string;
}

export function RadioCards<T extends string>({
  legend,
  value,
  onChange,
  options,
  columns = 2,
  legendHidden,
}: {
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: RadioCardOption<T>[];
  columns?: 1 | 2 | 3 | 4;
  legendHidden?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="cm-radio-cards">
      <legend className={legendHidden ? 'sr-only' : 'field__label'}>{legend}</legend>
      <div className={`cm-radio-cards__grid cm-radio-cards__grid--${columns}`}>
        {options.map((option) => (
          <label key={option.id} className={`cm-radio-card${value === option.id ? ' is-selected' : ''}`}>
            <input type="radio" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} />
            <span className="cm-radio-card__title">{option.title}</span>
            {option.description ? <span className="cm-radio-card__description">{option.description}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* --- Image upload ------------------------------------------------------------------ */

const MAX_IMAGE_BYTES = 1_500_000;

function readImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Choose an image file (PNG, JPG, SVG or WebP).'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error('Image is larger than 1.5 MB. Compress it and try again.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(file);
  });
}

export interface ImageUploadProps {
  label: string;
  value: string;
  onChange: (dataUrl: string) => void;
  hint?: string;
  aspect?: 'wide' | 'certificate' | 'square';
}

export function ImageUpload({ label, value, onChange, hint, aspect = 'wide' }: ImageUploadProps) {
  const inputId = useId();
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      onChange(await readImageFile(file));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div
        className={`cm-upload cm-upload--${aspect}${value ? ' has-image' : ''}`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void handleFile(event.dataTransfer.files[0]);
        }}
      >
        {value ? (
          <>
            <img src={value} alt="" className="cm-upload__image" />
            <div className="cm-upload__actions">
              <label htmlFor={inputId} className="btn btn--secondary cm-btn-sm">
                Replace
              </label>
              <button type="button" className="btn btn--secondary cm-btn-sm" onClick={() => onChange('')}>
                <X size={14} aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </>
        ) : (
          <label htmlFor={inputId} className="cm-upload__empty">
            <ImagePlus size={22} aria-hidden="true" />
            <span className="cm-upload__cta">Click to upload or drag an image here</span>
            <span className="cm-upload__meta">PNG, JPG, SVG or WebP, up to 1.5 MB</span>
          </label>
        )}
        <input
          id={inputId}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>
      {error ? <p className="field__error" role="alert">{error}</p> : hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  );
}
