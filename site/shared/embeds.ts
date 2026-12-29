/**
 * How a message of the director's shows a picture or a film: `![what one sees](studio/output/harbour/a.mp4#t=12.4)`.
 * Only files of the production, by their path from its top. Pure.
 */
const MEDIA = /\.(mp4|webm|mov|wav|mp3|ogg|flac|png|jpe?g|webp)$/i;
const EMBED = /!\[([^\]\n]*)\]\(\s*([^)\n]+?)\s*\)/g;

export interface Shown {
  file: string;
  caption?: string;
  /** the second a film begins at */
  at?: number;
  /** it was put there to be seen, and not only named: when it is missing, that is said */
  meant?: boolean;
}

/** One thing that is shown keeps this name, however often its message is read. */
export const keyOf = ({ file, at }: Shown): string => `${file}#${at ?? ''}`;

/** The path as the site writes it; nothing where it is no picture, film or sound of this production. */
export function mediaPath(written: string): string | undefined {
  const path = written.trim().replaceAll('\\', '/').replace(/^\.\//, '');
  return MEDIA.test(path) && path.includes('/') && !/^(\/|[a-z][a-z0-9+.-]*:)/i.test(path) && !path.split('/').includes('..') ? path : undefined;
}

function shownOf(caption: string, address: string): Shown | undefined {
  const [, written, second] = /^(.*?)(?:#t=(\d+(?:\.\d+)?))?$/.exec(address)!;
  const file = mediaPath(written);
  return file ? { file, ...(caption.trim() ? { caption: caption.trim() } : {}), ...(second ? { at: +second } : {}), meant: true } : undefined;
}

/** A line without what it shows, and what it shows. What cannot be shown stays as words. */
export function takenOut(line: string): { words: string; shown: Shown[] } {
  const shown: Shown[] = [];
  const words = line.replace(EMBED, (_, caption: string, address: string) => {
    const one = shownOf(caption, address);
    if (one) shown.push(one);
    return one ? '' : [caption.trim(), `\`${address}\``].filter(Boolean).join(' ');
  });
  return { words: shown.length ? words.replace(/[ \t]{2,}/g, ' ').trim() : words, shown };
}

/** For a line that holds only words, such as a notice: a picture is there by what stands beneath it. */
export const inWords = (words: string): string => words.replace(EMBED, (_, caption: string) => caption.trim() || 'a picture').replace(/\n{3,}/g, '\n\n');
