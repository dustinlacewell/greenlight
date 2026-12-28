/** What a department made for the film: each work with its pictures and its pages; and the talks about them. */
import { long } from '../../shared/folders.ts';
import { belongs, type TalkRow } from '../model/studio-talks.ts';
import type { StudioTalk } from '../../shared/types.ts';
import { files } from '../read/studio-disk.ts';
import { shotsOf, timeline } from '../read/studio-facts.ts';
import { talksOf, withCame } from '../read/studio-record.ts';
import { isOf } from './doing.ts';
import type { Dept } from './house.ts';
import { leavesOf } from './leaves.ts';
import { picturesOf, varied } from './pictures.ts';
import type { Work } from './shapes.ts';
import { line } from './research.ts';
import { upper } from './words.ts';

const SHOWN = 12;
/** Tools have their own part, and the record of talks is the talks. */
export const madeBy = (d: Dept) => d.works.filter((w) => !/^(stock|departments)\/|^record$/.test(w.path));

export async function worksOf(root: string, d: Dept): Promise<Work[]> {
  const film = timeline(root);
  const shots = film.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots);
  return Promise.all(madeBy(d).map(async ({ path, name }) => {
    const pictures = picturesOf(root, path);
    const folder = path.replace(/\.md$/, '');
    const pages = path.endsWith('.md')
      ? (await leavesOf(root, long(path.slice(0, path.lastIndexOf('/'))))).filter((l) => l.path === long(path))
      : files(root, long(path), 0).length || files(root, long(path)).length ? await leavesOf(root, long(path)) : [];
    const shot = shots.find((s) => s.id === shotsOf(film, folder)[0]);
    return {
      path, name: upper(name), ...(shot ? { shot: { id: shot.id, name: shot.name } } : {}),
      pictures: varied(pictures, SHOWN), more: Math.max(0, pictures.length - SHOWN), pages: pages.map(line),
    };
  }));
}

const isTheirs = (d: Dept) => {
  const folders = madeBy(d).map((w) => w.path);
  return (t: TalkRow) => isOf(t.title, d) || belongs(t, folders);
};
export const talksWith = (root: string, d: Dept): StudioTalk[] => withCame(root, talksOf(root, isTheirs(d)));
export const talksCount = (d: Dept, rows: TalkRow[]): number => rows.filter(isTheirs(d)).length;
