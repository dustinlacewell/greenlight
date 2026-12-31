/** The open argument of a department, with the page that tells it at length and a picture for each side. */
import { DIR, outputOf } from '../../shared/folders.ts';
import { read } from '../read/studio-disk.ts';
import type { Dept } from './house.ts';
import { picturesUnder } from './pictures.ts';
import type { Quarrel } from './shapes.ts';
import { facing, quarrelOf } from './skills.ts';

/** The pictures of an argument lie in the output under the name of its page. */
export function quarrelIn(root: string, d: Dept, journal: string): Quarrel | undefined {
  const q = quarrelOf(journal);
  if (!q) return;
  const { page, ...rest } = q;
  const at = page && [`${page}`, `${page}.md`, `${page}/${page.split('/').pop()}.md`].map((p) => `${DIR.departments}/${d.id}/${p}`).find((p) => p.endsWith('.md') && read(root, p) !== undefined);
  const pictures = page ? picturesUnder(root, `${outputOf(`departments/${d.id}`)}/${page.split('/').pop()!.replace(/\.md$/, '')}`) : [];
  const pair = facing(q.sides, pictures);
  return { ...rest, ...(at ? { page: at } : {}), ...(pair ? { pictures: pair } : {}) };
}
