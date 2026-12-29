import { DIR } from '../../../shared/folders.ts';
/**
 * The program that made a work. The crew keeps a page won.md for each place: what the patron loves there, and what
 * makes it. A work's program is the one named in the same row or paragraph. Where no page says it, nobody guesses. Pure.
 */
export interface Won { /** the place, "harbour" */ place: string; text: string; /** where the page of the place lies, if not in the areas */ at?: string }

const TOKEN = /`([^`\n]+)`/g;
const MEDIA = /\.(png|jpe?g|webp|mp4|webm|mov|wav|mp3|flac)$/i;
const CODE = /^([\w./-]+\.(?:py|cu))(?: [\w-]+)?$/;

/** A row of a table, a point of a list, or a paragraph; a heading goes with what stands under it. */
function blocks(text: string): string[] {
  const out: string[] = [];
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const last = out.length - 1;
    if (!line.trim()) { if (!/^#/.test(out[last] ?? '') || out[last].includes('\n')) out.push(''); }
    else if (/^\s*(\||[-*] )/.test(line)) out.push(line, '');
    else if (/^#/.test(line)) out.push(line);
    else if (last < 0) out.push(line);
    else out[last] += `\n${line}`;
  }
  return out.filter((b) => b.trim());
}

const lastPart = (token: string) => token.replace(/^(\.{3}|…)\/?/, '').replace(/^\/+/, '');

/** `file` is the work that `token` names, on the page of `place`. What lies in `loose`, the folder of dailies, is of any place. */
function names(token: string, file: string, place: string, loose?: string): boolean {
  const end = lastPart(token);
  if (!MEDIA.test(end) || end.startsWith('-')) return false;
  return file === end || (file.endsWith(`/${end}`) && (file.includes(`/${place}/`) || (!!loose && file.startsWith(`${loose}/`))));
}

/** Where a program may lie that a page names shortly: as it stands, in the place's own folders, beside the program before it. */
const spots = (code: string, place: string, at: string, beside?: string): string[] => {
  const end = lastPart(code);
  return [end, `${at}/${end}`, `${at}/${place}/${end}`, ...(beside ? [`${beside}/${end}`] : [])];
};

export function programOf(file: string, pages: Won[], exists: (path: string) => boolean, loose?: string): string | undefined {
  for (const { place, text, at = DIR.areas } of pages) {
    for (const block of blocks(text)) {
      const tokens = [...block.matchAll(TOKEN)].map((m) => m[1].trim());
      if (!tokens.some((t) => names(t, file, place, loose))) continue;
      let beside: string | undefined;
      for (const t of tokens) {
        if (/\/$/.test(t)) beside = lastPart(t).replace(/\/+$/, '');
        const code = CODE.exec(t)?.[1];
        const found = code && spots(code, place, at, beside).find(exists);
        if (found) return found;
      }
    }
  }
  return undefined;
}
