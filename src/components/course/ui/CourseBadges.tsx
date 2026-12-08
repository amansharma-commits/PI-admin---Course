import type { ReactNode } from 'react';
import type { Audience, CourseStatus } from '../../../types/course';
import { audienceName, statusName } from '../../../services/course/courseValidation';

export function StatusBadge({ status }: { status: CourseStatus }) {
  return (
    <span className={`cm-status cm-status--${status}`}>
      <span className="cm-status__dot" aria-hidden="true" />
      {statusName(status)}
    </span>
  );
}

const AUDIENCE_TAG: Record<Audience, string> = {
  special_educator: 'special_educator',
  teacher: 'teacher',
  parent: 'parent',
};

export function AudienceTags({ audiences, empty = '—' }: { audiences: Audience[]; empty?: string }) {
  if (audiences.length === 0) return <span className="cm-muted">{empty}</span>;
  return (
    <span className="cm-audience-tags">
      {audiences.map((audience) => (
        <span key={audience} className={`user-type-tag user-type-tag--${AUDIENCE_TAG[audience]}`}>
          {audienceName(audience)}
        </span>
      ))}
    </span>
  );
}

const THUMB_HUES = [234, 262, 199, 160, 24, 330, 210];

function hueFor(seed: string): number {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  return THUMB_HUES[hash % THUMB_HUES.length] ?? 234;
}

/** Course thumbnail, falling back to a generated initials tile. */
export function CourseThumb({ name, src, size = 'md' }: { name: string; src: string; size?: 'sm' | 'md' | 'lg' }) {
  if (src) return <img src={src} alt="" className={`cm-thumb cm-thumb--${size}`} />;
  const initials =
    name
      .split(/\s+/)
      .filter((word) => /^[A-Za-z]/.test(word))
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join('') || 'C';
  const hue = hueFor(name || 'course');
  return (
    <span
      className={`cm-thumb cm-thumb--${size} cm-thumb--generated`}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 85% 58%), hsl(${(hue + 40) % 360} 75% 42%))` }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

/** White card with a title row, used by every configuration screen. */
export function SectionCard({
  title,
  description,
  actions,
  children,
  id,
  flush,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  id?: string;
  flush?: boolean;
}) {
  return (
    <section className="cm-card" id={id} aria-labelledby={id ? `${id}-title` : undefined}>
      <header className="cm-card__head">
        <div>
          <h2 className="cm-card__title" id={id ? `${id}-title` : undefined}>
            {title}
          </h2>
          {description ? <p className="cm-card__description">{description}</p> : null}
        </div>
        {actions ? <div className="cm-card__actions">{actions}</div> : null}
      </header>
      <div className={flush ? 'cm-card__body cm-card__body--flush' : 'cm-card__body'}>{children}</div>
    </section>
  );
}
