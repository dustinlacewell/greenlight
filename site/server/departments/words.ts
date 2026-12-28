/** Titles and names as they are said, never as files are called. Pure. */
import { front } from '../read/studio-parse.ts';
import { plainName } from '../model/studio-words.ts';

export const nameOf = (file: string): string => {
  const bare = file.slice(file.lastIndexOf('/') + 1).replace(/\.md$/i, '');
  return plainName(bare);
};

const bare = (line: string) => line.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').replace(/\s+#+\s*$/, '').trim();
/** The lines of a page outside its blocks of code: a comment in a program is no heading. */
const said = (body: string) => body.replace(/^```[\s\S]*?^```.*$/gm, '');

export interface PageHead { title: string; what?: string; text: string }
/** A page's title is its heading; where it has none, its first smaller heading if that opens the page, else its name. */
export function headOf(raw: string, path: string): PageHead {
  const { what, body } = front(raw);
  const first = /^\s*(#{1,3}) +(.+)$/m.exec(said(body));
  const opens = !!first && !said(body).slice(0, first.index).trim();
  const main = /^# +(.+)$/m.exec(said(body));
  const line = main?.[0] ?? (opens ? first![0].trim() : undefined);
  const text = line ? body.replace(line, '') : body;
  return { title: (line ? bare(line.replace(/^#+ +/, '')) : nameOf(path)), what: what && bare(what), text: text.trim() };
}

/** The first sentence, or two where the first is a mere word or two. */
export function firstSentence(text: string, most = 220): string {
  const parts = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?:])\s+(?=["'(A-Z0-9])/);
  let out = parts[0];
  for (let i = 1; i < parts.length && out.split(' ').length < 5; i++) out += ` ${parts[i]}`;
  return cut(out, most);
}
export const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const cut = (text: string, most: number): string => (text.length > most ? `${text.slice(0, most - 1).replace(/\s+\S*$/, '')}…` : text);

/** What a small program says of itself in its first lines. */
export function saysOfItself(code: string): string {
  const doc = /^(?:#!.*\n|\s|#.*\n)*(?:"""|''')([\s\S]*?)(?:"""|''')/.exec(code.replace(/\r\n?/g, '\n'))?.[1]
    ?? /^\s*\/\*\*?([\s\S]*?)\*\//.exec(code)?.[1] ?? '';
  const line = firstSentence(doc.replace(/^\s*\* ?/gm, '').trim().split(/\n\s*\n/)[0] ?? '');
  // Some begin by shouting their name.
  return line.replace(/^([A-Z][A-Z' ,-]+)(?=[^A-Z])/, (loud) => (loud.trim().length > 3 ? loud.charAt(0) + loud.slice(1).toLowerCase() : loud));
}
