/**
 * Video URL helpers. YouTube / Vimeo page links are converted to their embed
 * form; other http(s) links are treated as direct video files.
 */

export type VideoTarget =
  | { kind: 'iframe'; src: string }
  | { kind: 'file'; src: string }
  | { kind: 'invalid'; reason: string };

export function resolveVideo(url: string): VideoTarget {
  const value = url.trim();
  if (!value) return { kind: 'invalid', reason: 'Add a video link.' };
  if (value.startsWith('blob:')) return { kind: 'file', src: value };

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { kind: 'invalid', reason: 'This is not a valid link. It should start with https://' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'invalid', reason: 'Only http(s) video links are supported.' };
  }

  const host = parsed.hostname.replace(/^www\.|^m\./, '');
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname.startsWith('/embed/')) return { kind: 'iframe', src: value };
    const id = parsed.searchParams.get('v') ?? (parsed.pathname.startsWith('/shorts/') ? parsed.pathname.split('/')[2] : null);
    if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
  }
  if (host === 'youtu.be') {
    const id = parsed.pathname.slice(1);
    if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
  }
  if (host === 'vimeo.com') {
    const id = parsed.pathname.split('/').filter(Boolean)[0];
    if (id && /^\d+$/.test(id)) return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
  }
  if (host === 'player.vimeo.com') return { kind: 'iframe', src: value };
  if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(parsed.pathname)) return { kind: 'file', src: value };

  // Unknown host: let the browser try to embed it.
  return { kind: 'iframe', src: value };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
