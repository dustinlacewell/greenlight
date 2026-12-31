/** What a department is known by: its skills with their best pieces, and what lies on its bench. Finds the pictures the journal only names. */
import { DIR, proofOf } from '../../shared/folders.ts';
import { departmentsOf } from '../model/history/departments.ts';
import { roomKey, roomOf, stretches } from '../model/history/rooms.ts';
import { saysOf } from '../model/history/stories.ts';
import { plainPlace } from '../model/studio-words.ts';
import { dayOf } from '../../shared/history.ts';
import { namer, roomsIn } from '../read/history-rooms.ts';
import { dailiesBeside } from '../read/beside.ts';
import { looked } from '../read/looked.ts';
import { files, list, mtime, read } from '../read/studio-disk.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { type Dept } from './house.ts';
import { leavesOf } from './leaves.ts';
import type { Bench, Pic, Skill } from './shapes.ts';
import { skillsOf, techniqueOf, type SkillRow } from './skills.ts';
import { journalOf as journalPage, stockCardOf } from '../../../core/production.ts';

const seen = (path: string) => ['image', 'video'].includes(kindOf(path) ?? '');
const pic = (root: string, path: string): Pic => ({ path, mtime: mtime(root, path) });
/** `stock/matter/timber/wet.py`, `timber`, `place/quay`: the folder of a part. */
function stockOf(root: string, part: string): string | undefined {
  const names = part.replace(/^stock\//, '').replace(/\/[\w-]+\.\w+$/, '');
  if (list(root, `${DIR.stock}/${names}`).files.includes('card.md')) return names;
  return list(root, DIR.stock).folders.map((kind) => `${kind}/${names}`).find((id) => list(root, `${DIR.stock}/${id}`).files.includes('card.md'));
}

/** Where the pictures of the film lie, and among them the one a journal means: the newest that ends so. */
const lying = (root: string): string[] => [DIR.output, ...dailiesBeside()].flatMap((at) => files(root, at)).filter(seen);
function meant(root: string, all: string[], row: SkillRow, stock?: string): string | undefined {
  for (const said of row.best) {
    const own = stock && `${DIR.stock}/${stock}/${said}`;
    if (own && list(root, `${DIR.stock}/${stock}`).files.includes(said)) return own;
    if (said === 'proof.png') continue;
    const found = all.filter((p) => p.endsWith(`/${said}`));
    if (found.length) return found.reduce((a, b) => (mtime(root, b) > mtime(root, a) ? b : a));
  }
  return stock && list(root, `${DIR.stock}/${stock}`).files.includes('proof.png') ? proofOf(stock) : undefined;
}

export async function skillsIn(root: string, d: Dept): Promise<Skill[]> {
  const journal = read(root, journalPage({ paths: DIR }, d.id));
  if (!journal) return [];
  const [rows, all, pages] = [skillsOf(journal), lying(root), await leavesOf(root, `${DIR.departments}/${d.id}/techniques`)];
  return rows.map((row) => {
    const stock = row.part && stockOf(root, row.part);
    const path = meant(root, all, row, stock || undefined);
    const page = techniqueOf(pages, { name: row.name, picture: path, stock: stock || undefined });
    const at = page?.path ?? (stock ? stockCardOf({ paths: DIR }, stock) : undefined);
    const { best: _, part: __, ...said } = row;
    return { ...said, ...(path ? { picture: pic(root, path) } : {}), ...(at ? { at } : {}) };
  });
}

/** The newest pictures it brought to the others, one of each message, with what it said of them. */
export async function benchOf(root: string, d: Dept, most: number): Promise<Bench[]> {
  const { folders, holds } = await looked(root);
  const depts = departmentsOf(list(root, DIR.departments).folders);
  const rooms = roomsIn(root, folders.filter((f) => holds(f, 'talk.md')), (path) => plainPlace(roomOf(path)));
  const named = namer(root);
  const own = rooms.flatMap((room) => stretches(room.said).flatMap((some) => some.flatMap((s, at) => (depts.ofVoice(s.who) === d.id ? [{ room, s, at, row: roomKey(room.path, some), day: dayOf(some[0].ts) }] : []))))
    .sort((a, b) => b.s.ts - a.s.ts);
  const out: Bench[] = [];
  for (const { room, s, at, row, day } of own) {
    const file = named(room, s).find((n) => n.shot && !n.later && seen(n.shot.path))?.shot;
    if (!file || out.some((b) => b.picture.path === file.path)) continue;
    const says = saysOf(s.text, depts.voices);
    out.push({ picture: { path: file.path, mtime: file.mtime }, ts: s.ts, room: room.title, day, row, at, ...(says ? { says } : {}) });
    if (out.length === most) break;
  }
  return out;
}
