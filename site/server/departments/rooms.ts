/** The departments as a list, and one department's front. */
import { DIR, outputOf } from '../../shared/folders.ts';
import { list, read } from '../read/studio-disk.ts';
import { rightNow } from '../read/right-now.ts';
import { rows as talkRows } from '../read/studio-record.ts';
import { doingOf, type Live } from './doing.ts';
import { depts, type Dept } from './house.ts';
import { journalOf, type Journal } from './journal.ts';
import { lastPicture, madeInAreas, picturesUnder } from './pictures.ts';
import { cardOf, fieldName } from './research.ts';
import { said } from './said.ts';
import { saysIn } from './said-in-rooms.ts';
import { benchOf, skillsIn } from './showing.ts';
import { facing, namedItems, quarrelOf } from './skills.ts';
import { chapter } from './journal.ts';
import type { Bench, Quarrel, Room, Skill, AllRooms } from './shapes.ts';
import { countsOf } from './shelves.ts';
import { toolsOf } from './tools.ts';
import { madeBy, talksCount } from './works.ts';
import { journalOf as journalPage, departmentOf } from '../../../core/production.ts';

/** Who is at work is told by the queue and the board; without them the page stands as well. */
const liveOf = (root: string): Promise<Live[]> => rightNow(root).then((n) => n.makers, () => []);

/** Each by the picture that stands large on its own page. */
export async function allRooms(root: string): Promise<AllRooms> {
  const fields = list(root, DIR.knowledge).folders;
  const rows = await Promise.all(depts(root).map(async (d) => {
    const picture = bestPiece(root, d, await skillsIn(root, d)) ?? (await benchOf(root, d, 1))[0]?.picture;
    return { id: d.id, name: d.name, question: d.question, ...(picture ? { picture: { path: picture.path, mtime: picture.mtime } } : {}) };
  }));
  return { rows, fields: fields.length, pages: (await Promise.all(fields.map((f) => fieldName(root, f)))).reduce((n, f) => n + f.pages, 0) };
}

const MARKS = ['refused', 'mixed', 'liked', 'loved'];
/** What the patron praised in words or with a heart, else what they liked, else the first with a picture. */
export function bestOf(skills: Skill[]): Skill | undefined {
  const worth = (s: Skill) => (s.grade ? MARKS.indexOf(s.grade) : s.words ? 3 : 1);
  return skills.filter((s) => s.picture).reduce<Skill | undefined>((a, b) => (a && worth(a) >= worth(b) ? a : b), undefined);
}

function bestPiece(root: string, d: Dept, skills: Skill[], bench: Bench[] = []): Room['best'] {
  const best = bestOf(skills);
  if (best) return { ...best.picture!, name: best.name, ...(best.words ? { words: best.words } : {}), ...(best.grade ? { grade: best.grade } : {}) };
  return lastPicture(root, d, madeInAreas(root)) ?? bench[0]?.picture;
}

/** The pictures of an argument lie in the output under the name of its page. */
function quarrelIn(root: string, d: Dept, journal: string): Quarrel | undefined {
  const q = quarrelOf(journal);
  if (!q) return;
  const { page, ...rest } = q;
  const at = page && [`${page}`, `${page}.md`, `${page}/${page.split('/').pop()}.md`].map((p) => `${DIR.departments}/${d.id}/${p}`).find((p) => p.endsWith('.md') && read(root, p) !== undefined);
  const pictures = page ? picturesUnder(root, `${outputOf(`departments/${d.id}`)}/${page.split('/').pop()!.replace(/\.md$/, '')}`) : [];
  const pair = facing(q.sides, pictures);
  return { ...rest, ...(at ? { page: at } : {}), ...(pair ? { pictures: pair } : {}) };
}

export async function roomOf(root: string, d: Dept): Promise<Room> {
  const talks = talkRows(root);
  const path = journalPage({ paths: DIR }, d.id);
  const text = read(root, path);
  const journal: Journal = text === undefined ? {} : journalOf(text);
  const says = await saysIn(root, d);
  const [skills, bench] = await Promise.all([skillsIn(root, d), benchOf(root, d, 3)]);
  const best = bestPiece(root, d, skills, bench);
  const quarrel = text === undefined ? undefined : quarrelIn(root, d, text);
  const cards = await Promise.all(d.digs.map((f) => cardOf(root, f)));
  const fields = cards.map(({ id, name, pages }) => ({ id, name, pages }));
  return {
    id: d.id, name: d.name, question: d.question, owns: d.owns, hands: d.hands,
    doing: doingOf(root, d, await liveOf(root), talks),
    ...(text === undefined ? {} : { journal: path }),
    after: said(root, path, journal.after), cannot: said(root, path, journal.cannot), look: said(root, path, journal.look),
    more: said(root, departmentOf({ paths: DIR }, d.id), d.more),
    ...(best ? { best } : {}), skills, bench, lacks: namedItems(chapter(text ?? '', /can.t do yet/i) ?? '').slice(0, 3), ...(journal.next ? { rung: journal.next } : {}), ...(quarrel ? { quarrel } : {}),
    counts: {
      ...await countsOf(root, d), research: fields.reduce((n, f) => n + f.pages, 0),
      tools: toolsOf(root, d).reduce((n, s) => n + s.tools.length, 0), work: madeBy(d).length, talks: says.length + talksCount(d, talks),
    },
    ...(says.length ? { says: says[0] } : {}),
    fields, finds: cards.slice(0, 6).flatMap((c) => c.finds.slice(0, 1).map((f) => ({ ...f, field: c.name }))),
  };
}
