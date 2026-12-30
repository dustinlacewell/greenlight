/** What stands behind the words of a remark: the files it is on, the frame they drew on, the pictures they sent, when it was finished (docs/formats/notes.md). Pure. */

/** at the end of the words */
export const ON_FILES = /(?:^| )\[on (`[^`]+`(?:, `[^`]+`)*)\]$/;

export const onFiles = (paths: string[]): string =>
  (paths.length ? ` [on ${paths.map((p) => `\`${p.replace(/[`|\n]/g, '')}\``).join(', ')}]` : '');
export function takeOnFiles(text: string): { rest: string; files: string[] } {
  const m = ON_FILES.exec(text);
  return m ? { rest: text.slice(0, m.index), files: [...m[1].matchAll(/`([^`]+)`/g)].map((x) => x[1]) } : { rest: text, files: [] };
}

const LAST = / \{picture ([\w./-]+\.(?:png|jpe?g|webp))\}$/;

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

/** `marked`: the file of the frame they drew on. `pictures`: those they sent with it. */
export interface Marked { rest: string; marked?: string; pictures?: string[]; finished?: string; writing?: boolean; before?: string }

/** "... {marked vision/marks/x/y.png} {picture vision/marks/x/z.jpg} {finished 22:07} {still writing} {answered before: ...}" at the end of a note. */
export function readMarks(text: string): Marked {
  const out: Marked = { rest: text };
  const take = (form: RegExp): string | undefined => {
    const m = form.exec(out.rest);
    if (!m) return undefined;
    out.rest = out.rest.slice(0, m.index);
    return m[1] ?? '';
  };
  const before = take(/ \{answered before: (.*)\}$/);
  const writing = take(/ \{still writing\}$/);
  const finished = take(/ \{finished ([\d: -]+)\}$/);
  const { rest, pictures } = takePictureMarks(out.rest);
  out.rest = rest;
  const marked = take(/ \{marked ([\w./-]+)\}$/);
  take(/ \{of ([\w./-]+)\}$/);
  return { ...out, marked, pictures, before, writing: writing !== undefined || undefined, finished };
}

export const writeMarks = ({ rest, marked, pictures, finished, writing, before }: Marked): string =>
  `${rest}${marked ? ` {marked ${marked}}` : ''}${pictureMarks(pictures)}${finished ? ` {finished ${finished}}` : ''}${writing ? ' {still writing}' : ''}${before ? ` {answered before: ${before}}` : ''}`;
