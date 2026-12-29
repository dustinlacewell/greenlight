/** What the crew works on, read off the board where no program writes a page of efforts: one effort for each place. Pure. */
import { asFolder, short, workName } from '../../shared/folders.ts';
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

const holds = (e: RawEffort, place: string) => e.where.some((w) => place === short(w) || place.startsWith(`${short(w)}/`));
/**
 * A page of efforts is kept by hand and falls behind; the board is written with every job. So a piece with an open job
 * is at work, whatever the page says, and a job in a place no piece of the page holds is a piece of its own.
 * What waits for the patron's word goes on waiting.
 */
export function withBoard(own: RawEffort[], facts: BoardFacts): RawEffort[] {
  const placeOf = (r: BoardRow) => workName(r.scene, facts.departments);
  const open = facts.rows.filter((r) => !r.closed && /\w/.test(r.scene));
  const nearest = (place: string) => own.filter((e) => holds(e, place)).sort((a, b) => depth(b, place) - depth(a, place))[0];
  const busy = new Set(open.map((r) => nearest(placeOf(r))?.id));
  const homeless = open.filter((r) => !nearest(placeOf(r)));
  return [
    ...own.map((e): RawEffort => (busy.has(e.id) && e.state !== 'you' ? { ...e, state: 'working' } : e)),
    ...effortsOf({ ...facts, rows: homeless, next: [], waiting: [] }).filter((e) => !own.some((o) => o.id === e.id)),
  ];
}
const depth = (e: RawEffort, place: string) => Math.max(...e.where.map(short).filter((w) => place === w || place.startsWith(`${w}/`)).map((w) => w.length));
