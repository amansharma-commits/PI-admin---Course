import type { ReactNode } from 'react';

/** Plain-language heading at the top of a settings or builder page. */
export function PageIntro({ eyebrow, title, text, aside }: { eyebrow?: string; title: string; text: ReactNode; aside?: ReactNode }) {
  return (
    <div className="cm-step-intro">
      <div>
        {eyebrow ? <p className="cm-step-intro__eyebrow">{eyebrow}</p> : null}
        <h2 className="cm-step-intro__title">{title}</h2>
        <p className="cm-step-intro__text">{text}</p>
      </div>
      {aside ? <div className="cm-step-intro__aside">{aside}</div> : null}
    </div>
  );
}
