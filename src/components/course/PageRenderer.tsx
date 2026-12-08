import { Download, FileText, FileType2 } from 'lucide-react';
import type { ContentBlock, ContentPage } from '../../types/course';
import { sessionFileUrl } from '../../services/course/sessionFiles';
import { RichTextView } from './ui/RichTextEditor';
import { VideoPlayer } from './VideoPlayer';

/** Learner-facing rendering of one learning page. */
export function PageRenderer({ page }: { page: ContentPage }) {
  return (
    <article className="cm-page-render">
      <h2 className="cm-page-render__title">{page.title}</h2>
      {page.blocks.length === 0 ? <p className="cm-muted">This page has no content yet.</p> : null}
      {page.blocks.map((block) => (
        <BlockRenderer key={block.id} block={block} />
      ))}
    </article>
  );
}

export function BlockRenderer({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case 'rich_text':
      return <RichTextView html={block.html} className="cm-page-render__text" />;
    case 'image':
      return block.url ? (
        <figure className="cm-page-render__figure">
          <img src={block.url} alt={block.alt} />
          {block.caption ? <figcaption>{block.caption}</figcaption> : null}
        </figure>
      ) : (
        <p className="cm-render-missing">Image not uploaded yet.</p>
      );
    case 'video':
      return (
        <figure className="cm-page-render__figure">
          <VideoPlayer
            url={block.source === 'upload' ? sessionFileUrl(block.id) ?? '' : block.url}
            fileName={block.source === 'upload' ? block.fileName : undefined}
            title={block.caption || 'Lesson video'}
          />
          {block.caption ? <figcaption>{block.caption}</figcaption> : null}
        </figure>
      );
    case 'file': {
      const Icon = block.fileKind === 'pdf' ? FileType2 : FileText;
      const href = sessionFileUrl(block.id) ?? block.url;
      return (
        <div className="cm-file-card">
          <span className={`cm-file-card__icon cm-file-card__icon--${block.fileKind}`} aria-hidden="true">
            <Icon size={20} />
          </span>
          <div className="cm-file-card__text">
            <p className="cm-file-card__title">{block.title || block.fileName || 'Untitled resource'}</p>
            <p className="cm-file-card__meta">
              {block.fileKind === 'pdf' ? 'PDF' : 'Document'}
              {block.sizeLabel ? ` · ${block.sizeLabel}` : ''}
              {block.fileName && block.title ? ` · ${block.fileName}` : ''}
            </p>
          </div>
          {block.downloadable ? (
            href ? (
              <a className="btn btn--secondary cm-btn-sm" href={href} download={block.fileName || true}>
                <Download size={15} aria-hidden="true" />
                <span>Download</span>
              </a>
            ) : (
              <span className="btn btn--secondary cm-btn-sm is-static" title="Available once the file is stored on the server">
                <Download size={15} aria-hidden="true" />
                <span>Download</span>
              </span>
            )
          ) : (
            <span className="cm-small cm-muted">View only</span>
          )}
        </div>
      );
    }
  }
}
