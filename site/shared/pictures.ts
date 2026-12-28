/** Pictures that went with a remark of theirs: their names in the marks folder, and how a line names them. Pure. */
import { asFolder, pages } from './folders.ts';

/** as many as go with one remark */
export const MOST_PICTURES = 8;
export const isPictureId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{6,60}$/.test(v);

/** The end of a name, by which the same picture sent again is known. */
export const pictureEnd = (id: string): string => `-picture-${id.replace(/[^a-z0-9]/g, '').slice(-8)}`;
/** `when`: "2026-12-27 16:31". Without the kind of file. */
export const pictureName = (thing: string, when: string, id: string): string =>
  `${pages.marks}/${asFolder(thing)}/${when.replace(' ', '-').replace(':', '')}${pictureEnd(id)}`;

const ONE = /\{picture ([\w./-]+\.(?:png|jpe?g|webp))\}/;
const LAST = new RegExp(` ${ONE.source}$`);

/** " {picture a} {picture b}": it stands behind the words. */
export const pictureMarks = (paths: string[] = []): string => paths.map((p) => ` {picture ${p}}`).join('');
/** The marks at the very end of a line, taken off it. */
export function takePictureMarks(line: string): { rest: string; pictures?: string[] } {
  const pictures: string[] = [];
  let rest = line;
  for (let m = LAST.exec(rest); m; m = LAST.exec(rest)) {
    pictures.unshift(m[1]);
    rest = rest.slice(0, m.index);
  }
  return { rest, ...(pictures.length ? { pictures } : {}) };
}
/** Those of a field of a verdict or a question. */
export const picturesIn = (field = ''): string[] | undefined => takePictureMarks(` ${field}`).pictures;
/** Each once, in the order they came. */
export const allPictures = (...lists: (string[] | undefined)[]): string[] | undefined => {
  const all = [...new Set(lists.flatMap((l) => l ?? []))];
  return all.length ? all : undefined;
};
