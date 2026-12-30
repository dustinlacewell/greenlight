/** A picture that came back with a step, exactly as it was seen: out of the record that Claude Code keeps of the talk, or of an agent. */
import { open, type FileHandle } from 'node:fs/promises';

export interface Picture { type: string; data: Buffer }
/** Nothing else is given out as a picture. */
const TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
/** Such a record can hold hundreds of megabytes: it is searched from its end, in pieces of this size. */
const PIECE = 4_000_000;
const NEWLINE = 10;

type Part = { type?: string; tool_use_id?: string; content?: unknown; source?: { type?: string; media_type?: string; data?: string } };
/** The pictures of one step in one line of the record. Pure. */
export function picturesIn(line: string, step: string): Picture[] {
  let content: unknown;
  try { content = (JSON.parse(line) as { message?: { content?: unknown } } | null)?.message?.content; } catch { return []; }
  const answer = Array.isArray(content) ? (content as Part[]).find((p) => p?.type === 'tool_result' && p.tool_use_id === step) : undefined;
  return Array.isArray(answer?.content) ? (answer.content as Part[]).filter((p) => p?.type === 'image')
    .map(({ source }) => ({ type: source?.media_type ?? '', data: Buffer.from(source?.data ?? '', 'base64') })) : [];
}

async function piece(file: FileHandle, from: number, to: number): Promise<Buffer> {
  const all = Buffer.alloc(to - from);
  return all.subarray(0, (await file.read(all, 0, all.length, from)).bytesRead);
}
/** The whole line around a place in the file. */
async function lineAt(file: FileHandle, place: number, size: number): Promise<string> {
  let [from, to] = [place, place];
  for (let found = false; from > 0 && !found;) {
    const start = Math.max(0, from - PIECE);
    const at = (await piece(file, start, from)).lastIndexOf(NEWLINE);
    found = at >= 0;
    from = found ? start + at + 1 : start;
  }
  for (let found = false; to < size && !found;) {
    const end = Math.min(size, to + PIECE);
    const at = (await piece(file, to, end)).indexOf(NEWLINE);
    found = at >= 0;
    to = found ? to + at : end;
  }
  return (await piece(file, from, to)).toString('utf8');
}

/** `n`: which of the step's pictures, from 0. */
export async function pictureOf(path: string, step: string, n: number, chunk = PIECE): Promise<Picture | undefined> {
  const wanted = Buffer.from(`"tool_use_id":"${step}"`);
  const file = await open(path, 'r');
  try {
    const { size } = await file.stat();
    for (let to = size; to > 0; to -= chunk) {
      const from = Math.max(0, to - chunk);
      // A little of the next piece too: the name may lie across the cut.
      const here = await piece(file, from, Math.min(size, to + wanted.length - 1));
      for (let at = here.lastIndexOf(wanted); at >= 0; at = at > 0 ? here.lastIndexOf(wanted, at - 1) : -1) {
        const found = picturesIn(await lineAt(file, from + at, size), step);
        if (found.length) return found[n] && TYPES.has(found[n].type) ? found[n] : undefined;
      }
    }
    return undefined;
  } finally { await file.close(); }
}
