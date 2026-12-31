/** What a department can do, each with its best piece, and the last it brought to the others. Finds the pictures the journal only names. */
import { DIR, proofOf } from '../../shared/folders.ts';
import { namer, roomsIn } from '../read/history-rooms.ts';
import { dailiesBeside } from '../read/beside.ts';
import { departmentsIn } from '../read/studio-facts.ts';
import { looked } from '../read/looked.ts';
import { files, list, mtime, read } from '../read/studio-disk.ts';
import type { Grade } from '../../../core/formats/verdicts.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { type Dept } from './house.ts';
import { leavesOf } from './leaves.ts';
import type { Pic } from './shapes.ts';
import { skillsOf, techniqueOf, type SkillRow } from './skills.ts';
import { journalOf as journalPage } from '../../../core/production.ts';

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
function meant(root: string, all: string[], row: Pick<SkillRow, 'best'>, stock?: string): string | undefined {
  for (const said of row.best) {
    const own = stock && `${DIR.stock}/${stock}/${said}`;
    if (own && list(root, `${DIR.stock}/${stock}`).files.includes(said)) return own;
    if (said === 'proof.png') continue;
    const found = all.filter((p) => p.endsWith(`/${said}`));
    if (found.length) return found.reduce((a, b) => (mtime(root, b) > mtime(root, a) ? b : a));
  }
  return stock && list(root, `${DIR.stock}/${stock}`).files.includes('proof.png') ? proofOf(stock) : undefined;
}

/** One thing it can do, with its best piece and what the patron said of that. `at`: the technique that tells how. */
export interface Skill { name: string; picture?: Pic; words?: string; grade?: Grade; at?: string }
export async function skillsIn(root: string, d: Dept): Promise<Skill[]> {
  const journal = read(root, journalPage({ paths: DIR }, d.id));
  if (!journal) return [];
  const [rows, all, pages] = [skillsOf(journal), lying(root), await leavesOf(root, `${DIR.departments}/${d.id}/techniques`)];
  return rows.map(({ best, part, ...said }) => {
    const stock = part && stockOf(root, part);
    const path = meant(root, all, { best }, stock || undefined);
    const at = techniqueOf(pages, { name: said.name, picture: path, stock: stock || undefined })?.path;
    return { ...said, ...(path ? { picture: pic(root, path) } : {}), ...(at ? { at } : {}) };
  });
}

const MARKS = ['refused', 'mixed', 'liked', 'loved'];
/** What the patron praised in words or with a heart, else what they liked, else the first with a picture. */
export function bestOf(skills: Skill[]): (Pic & { name: string }) | undefined {
  const worth = (s: Skill) => (s.grade ? MARKS.indexOf(s.grade) : s.words ? 3 : 1);
  const best = skills.filter((s) => s.picture).reduce<Skill | undefined>((a, b) => (a && worth(a) >= worth(b) ? a : b), undefined);
  return best && { ...best.picture!, name: best.name };
}

/** The newest picture it brought to the others. */
export async function lastBrought(root: string, d: Dept): Promise<Pic | undefined> {
  const { folders, holds } = await looked(root);
  const depts = departmentsIn(root);
  const rooms = roomsIn(root, folders.filter((f) => holds(f, 'talk.md')), (path) => path);
  const named = namer(root);
  const own = rooms.flatMap((room) => room.said.flatMap((s) => (depts.ofWho(s.who).includes(d.id) ? [{ room, s }] : []))).sort((a, b) => b.s.ts - a.s.ts);
  for (const { room, s } of own) {
    const file = named(room, s).find((n) => n.shot && !n.later && seen(n.shot.path))?.shot;
    if (file) return { path: file.path, mtime: file.mtime };
  }
}
