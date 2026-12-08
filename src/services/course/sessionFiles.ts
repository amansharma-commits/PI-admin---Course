/**
 * Uploaded videos and documents are too large for browser storage, so this
 * prototype keeps them as in-memory object URLs for the current session only.
 * The saved course keeps the file name and size; in production the upload
 * goes to the media server and the returned URL is stored on the block.
 */

const files = new Map<string, string>();

export function registerSessionFile(blockId: string, file: File): string {
  const previous = files.get(blockId);
  if (previous) URL.revokeObjectURL(previous);
  const url = URL.createObjectURL(file);
  files.set(blockId, url);
  return url;
}

export function sessionFileUrl(blockId: string): string | undefined {
  return files.get(blockId);
}

export function forgetSessionFile(blockId: string): void {
  const url = files.get(blockId);
  if (url) URL.revokeObjectURL(url);
  files.delete(blockId);
}
