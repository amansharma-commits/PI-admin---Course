import { Film } from 'lucide-react';
import { resolveVideo } from '../../services/course/media';

/** Renders an embedded, external or uploaded video, or an explanatory placeholder. */
export function VideoPlayer({ url, fileName, title }: { url: string; fileName?: string; title: string }) {
  if (!url && fileName) {
    return (
      <div className="cm-video cm-video--placeholder">
        <Film size={26} aria-hidden="true" />
        <p>
          <strong>{fileName}</strong>
        </p>
        <p className="cm-small">Uploaded videos play in the session they were added in. In production the file is served from the media server.</p>
      </div>
    );
  }
  const target = resolveVideo(url);
  if (target.kind === 'invalid') {
    return (
      <div className="cm-video cm-video--placeholder">
        <Film size={26} aria-hidden="true" />
        <p className="cm-small">{target.reason}</p>
      </div>
    );
  }
  if (target.kind === 'file') {
    return (
      <div className="cm-video">
        <video src={target.src} controls preload="metadata" aria-label={title} />
      </div>
    );
  }
  return (
    <div className="cm-video">
      <iframe
        src={target.src}
        title={title}
        loading="lazy"
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  );
}
