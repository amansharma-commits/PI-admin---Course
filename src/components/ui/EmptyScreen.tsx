import type { LucideIcon } from 'lucide-react';

export interface EmptyScreenProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

/**
 * Placeholder body for modules that already have a navigation entry but no
 * screen built yet. Keeps the page shell (header + spacing) identical to the
 * real report screens so the empty module does not look broken.
 */
export function EmptyScreen({ icon: Icon, title, description }: EmptyScreenProps) {
  return (
    <section className="empty-screen">
      <span className="empty-screen__icon" aria-hidden="true">
        <Icon size={22} />
      </span>
      <h2 className="empty-screen__title">{title}</h2>
      <p className="empty-screen__text">{description}</p>
    </section>
  );
}
