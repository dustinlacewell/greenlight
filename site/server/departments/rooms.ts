/** The departments as a list, and one department's front. */
import { DIR } from '../../shared/folders.ts';
import { list } from '../read/studio-disk.ts';
import { rows as talkRows } from '../read/studio-record.ts';
import { doingOf } from './doing.ts';
import { depts, type Dept } from './house.ts';
import { lastPicture, madeInAreas, ownPicture } from './pictures.ts';
import { fieldName } from './research.ts';
import { saysIn } from './said-in-rooms.ts';
import { countsOf } from './shelves.ts';
import type { AllRooms, Room } from './shapes.ts';
import { bestOf, lastBrought, skillsIn } from './showing.ts';
import { toolsOf } from './tools.ts';
import { madeBy, talksCount } from './works.ts';

/** Each by the picture that stands large on its own page. */
export async function allRooms(root: string): Promise<AllRooms> {
  const fields = list(root, DIR.knowledge).folders;
  const rows = await Promise.all(depts(root).map(async (d) => {
    const best = await bestPiece(root, d);
    return { id: d.id, name: d.name, question: d.question, ...(best ? { picture: { path: best.path, mtime: best.mtime } } : {}), ...faceOf(root, d) };
  }));
  return { rows, fields: fields.length, pages: (await Promise.all(fields.map((f) => fieldName(root, f)))).reduce((n, f) => n + f.pages, 0) };
}

const faceOf = (root: string, d: Dept): Pick<Room, 'face'> => { const face = ownPicture(root, d, 'face'); return face ? { face } : {}; };

/** The cover it was given, else what it does best, else the last picture of its works, else the last it brought to the others. */
async function bestPiece(root: string, d: Dept): Promise<Room['best']> {
  return ownPicture(root, d, 'cover') ?? bestOf(await skillsIn(root, d)) ?? lastPicture(root, d, madeInAreas(root)) ?? lastBrought(root, d);
}

export async function roomOf(root: string, d: Dept): Promise<Room> {
  const talks = talkRows(root);
  const [says, best, counts, fields] = await Promise.all([saysIn(root, d), bestPiece(root, d), countsOf(root, d), Promise.all(d.digs.map((f) => fieldName(root, f)))]);
  return {
    id: d.id, name: d.name, question: d.question, doing: doingOf(root, d, talks), ...(best ? { best } : {}), ...faceOf(root, d),
    counts: {
      ...counts, research: fields.reduce((n, f) => n + f.pages, 0),
      tools: toolsOf(root, d).reduce((n, s) => n + s.tools.length, 0), work: madeBy(d).length, talks: says.length + talksCount(d, talks),
    },
    fields,
  };
}
