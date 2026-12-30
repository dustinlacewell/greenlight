/** What kind of thing a file is, by its ending. Pure. */
export type MediaKind = 'image' | 'video' | 'audio';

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

/** The films that ffmpeg is asked about; a browser does not show every one of them. */
export const FILMS = ['.mp4', '.webm', '.mov', '.mkv'];
export const isFilm = (path: string): boolean => FILMS.includes(`.${ext(path)}`);
