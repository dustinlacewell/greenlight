/** What the director wrote to the patron on the page "Director" (docs/formats/directors-talk.md), for the bell. No page there: nothing. */
import { DIR } from '../../shared/folders.ts';
import { inWords } from '../../shared/embeds.ts';
import type { DirectorLine } from '../../shared/notices.ts';
import { stamp } from '../../../core/formats/times.ts';

export const directorPage = (): string => `${DIR.record}/director.jsonl`;
/** The bell never tells of more than the newest. */
const NEWEST = 300;

export function directorLines(page: string): DirectorLine[] {
  let turn = 0;
  const out: DirectorLine[] = [];
  for (const line of page.split('\n')) {
    let m: Record<string, unknown>;
    try { m = JSON.parse(line); } catch { continue; }
    if (!m || typeof m !== 'object') continue;
    if (m.who === 'patron') turn++;
    if (m.who !== 'director' || typeof m.id !== 'string' || typeof m.at !== 'string') continue;
    out.push({ id: m.id, ts: stamp(m.at), words: inWords(String(m.words ?? '')), turn, ...(m.kind === 'question' ? { asks: true } : {}) });
  }
  return out.slice(-NEWEST);
}
