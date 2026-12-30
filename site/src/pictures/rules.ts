/** What may go with a remark, how large it goes, and what of a clipboard is taken. Pure. */
import { MOST_PICTURES } from '../../shared/pictures.ts';

/** Without HEIC in this list an iPhone hands over a JPEG. */
export const KINDS = ['image/jpeg', 'image/png', 'image/webp'];
export const LONGEST = 2400;
const MOST_MB = 60;

export const FULL = `${MOST_PICTURES} pictures go with one remark. Send these first, or take one off.`;

const isHeic = (file: { type: string; name?: string }) => /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name ?? '');
export const isPicture = (file: { type: string; name?: string }): boolean => isHeic(file) || (file.type.startsWith('image/') && file.type !== 'image/svg+xml');

export function refusalOf(file: { type: string; name?: string; size: number }): string | undefined {
  if (isHeic(file)) return undefined; // some browsers can read it: the reading decides
  if (!isPicture(file)) return 'Only a picture: JPEG, PNG or WebP.';
  if (file.size > MOST_MB * 1_000_000) return `The picture is over ${MOST_MB} MB. Take a screenshot of it, then put in the screenshot.`;
}
export const unreadable = (file: { type: string; name?: string }): string =>
  (/heic|heif/i.test(`${file.type} ${file.name ?? ''}`) ? 'This is an iPhone HEIC picture. Take a screenshot of it, then put in the screenshot.'
    : 'This picture could not be read. Take a screenshot of it, then put in the screenshot.');

/** The same shape, with its longest side no longer than `most`. */
export function smaller(width: number, height: number, most = LONGEST): { width: number; height: number } {
  const by = Math.min(1, most / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * by)), height: Math.max(1, Math.round(height * by)) };
}

/** How many of `more` still fit. */
export const roomFor = (held: number, more: number): number => Math.max(0, Math.min(more, MOST_PICTURES - held));

/** The names of files that are no pictures, as they are written into the words at `at`: the page is never told where on the disk they lie. */
export function namesAt(words: string, at: number, names: string[]): string {
  const before = at > 0 && !/\s/.test(words[at - 1]) ? ' ' : '';
  return before + names.map((n) => `\`${n}\` `).join('');
}

interface Clip { text: string; files: { type: string; name?: string }[] }
/**
 * Words win: a copied piece of Word or of a table brings a picture of itself along, and they want the words. Where the
 * text is only the picture's own name or address, it is the picture they want.
 */
export function takenFrom({ text, files }: Clip): 'words' | 'pictures' {
  if (!files.length) return 'words';
  const words = text.trim();
  const names = files.map((f) => f.name).filter(Boolean);
  const onlyNames = words.split(/\r?\n/).every((l) => names.includes(l.trim().split(/[\\/]/).at(-1)));
  return !words || onlyNames || /^(https?|data|blob|file):\S+$/.test(words) ? 'pictures' : 'words';
}
