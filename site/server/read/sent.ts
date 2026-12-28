import { stamp, unix, type Read } from './text.ts';

export interface Sent { ts: number; when: string; file: string; note: string }

/** verdicts/sent.md, the lines that `greenlight sent` writes. */
export function readSent(text: string): Read<Sent> {
  const out: Read<Sent> = { items: [], bad: [] };
  for (const line of unix(text).split('\n')) {
    if (!line.startsWith('- ')) continue;
    const m = /^- (\d{4}-\d\d-\d\d \d\d:\d\d) \| `([^`]+)` \| \w+ \| (.*)$/.exec(line);
    if (m) out.items.push({ ts: stamp(m[1]), when: m[1], file: m[2], note: m[3].trim() });
    else out.bad.push(`sent.md: a line is not in its shape: ${line.slice(0, 60)}`);
  }
  return out;
}
