/** What the crew works on, read off the board where no program writes a page of efforts: one effort for each place. Pure. */
import { asFolder, workName } from '../../shared/folders.ts';
import type { BoardRow, NowLine } from '../../shared/types.ts';
import type { RawEffort } from '../read/efforts.ts';

export interface BoardFacts {
  rows: BoardRow[];
  next: NowLine[];
  /** the pieces something waits for the patron in */
  waiting: string[];
  shots: { id: string; name: string }[];
  areas: { id: string; name: string }[];
  departments: string[];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const slug = (s: string) => asFolder(s).replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
/** "boat-sound: the hull lands": what is done, and by whom where that is all there is. */
const job = (who: string) => cap(who.replace(/^[^:]{1,40}:\s*/, '').trim() || who);

export function effortsOf({ rows, next, waiting, shots, areas, departments }: BoardFacts): RawEffort[] {
  const out: RawEffort[] = [];
  const add = (place: string, state: RawEffort['state'], now: string, who = '') => {
    const shot = shots.find((s) => s.id === place);
    const named = shot ?? areas.find((a) => a.id === place);
    const nowhere = !/[\w]/.test(place);
    const id = slug(nowhere ? who : place);
    if (!id || out.some((e) => e.id === id)) return;
    out.push({ id, name: named?.name ?? (nowhere ? job(who) : cap(place.slice(place.lastIndexOf('/') + 1).replaceAll('-', ' '))), state, now,
      shots: shot ? [shot.id] : [], where: nowhere ? [] : [workName(place, departments)] });
  };
  for (const r of rows) if (!r.closed) add(r.scene, 'working', cap(r.due) || job(r.who), r.who);
  for (const id of waiting) add(id, 'you', '');
  for (const n of next) add(n.id, 'next', n.words);
  return out;
}
