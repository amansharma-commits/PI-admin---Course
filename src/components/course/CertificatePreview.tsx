import { Award } from 'lucide-react';
import type { CertificateTemplate } from '../../types/course';

export interface CertificatePreviewProps {
  template: CertificateTemplate;
  heading: string;
  description: string;
  courseName: string;
  achievement?: string;
  learnerName?: string;
  date?: string;
  certificateId?: string;
  compact?: boolean;
}

/** Visual certificate used in the Certificate Manager and the learner preview. */
export function CertificatePreview({
  template,
  heading,
  description,
  courseName,
  achievement,
  learnerName,
  date,
  certificateId,
  compact,
}: CertificatePreviewProps) {
  return (
    <div
      className={`cm-cert cm-cert--${template.style}${compact ? ' cm-cert--compact' : ''}`}
      style={{
        ['--cert-accent' as string]: template.accent,
        backgroundImage: template.backgroundUrl ? `url(${template.backgroundUrl})` : undefined,
      }}
      role="img"
      aria-label={`${heading} for ${learnerName ?? 'learner'}`}
    >
      <div className="cm-cert__frame">
        <div className="cm-cert__brand">
          <span className="cm-cert__logo" aria-hidden="true">
            PI
          </span>
          <span>Project Inclusion</span>
        </div>
        <Award className="cm-cert__seal" size={compact ? 26 : 34} aria-hidden="true" />
        <p className="cm-cert__heading">{heading || 'Certificate'}</p>
        <p className="cm-cert__presented">This is to certify that</p>
        {learnerName !== undefined ? <p className="cm-cert__name">{learnerName}</p> : <p className="cm-cert__name cm-cert__name--hidden">—</p>}
        <p className="cm-cert__description">{description}</p>
        {achievement ? <p className="cm-cert__achievement">{achievement}</p> : null}
        <p className="cm-cert__course">{courseName}</p>
        <div className="cm-cert__foot">
          <span>{date ? `Date: ${date}` : ''}</span>
          <span>{certificateId ? `ID: ${certificateId}` : ''}</span>
        </div>
      </div>
    </div>
  );
}
