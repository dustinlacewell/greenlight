import type { MediaKind } from '../../shared/types.ts';

export const MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
  wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', flac: 'audio/flac',
};
export const ext = (path: string): string => path.slice(path.lastIndexOf('.') + 1).toLowerCase();
export function kindOf(path: string): MediaKind | undefined {
  const mime = MIME[ext(path)];
  return mime ? (mime.split('/')[0] as MediaKind) : undefined;
}
