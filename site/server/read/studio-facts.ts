/** Which departments there are, what began with them, and which shots of the film a piece of work was made for. */
import { DIR, pages, short } from '../../shared/folders.ts';
import { filmTree } from './film-tree.ts';
import { holds } from './made-shot.ts';
import { list, read } from './studio-disk.ts';
import { begun } from '../../../core/formats/begun.ts';
import { frontMatter } from '../../../core/formats/pages.ts';
import { stamp } from '../../../core/formats/times.ts';
import { wasIn, type Beginning, type Named } from '../../../core/rules/whose.ts';
import { departmentsOf, type Departments } from '../model/history/departments.ts';
import type { Timeline } from '../../../core/formats/timeline.ts';

export const departmentIds = (root: string): string[] =>
  list(root, DIR.departments).folders.filter((f) => list(root, `${DIR.departments}/${f}`).files.includes('department.md'));

const namedIn = (root: string): Named[] => list(root, DIR.departments).folders
  .map((id) => ({ id, was: wasIn(frontMatter(read(root, `${DIR.departments}/${id}/department.md`) ?? '').head) }));
const beginningsIn = (root: string): Beginning[] => begun(read(root, pages.begun) ?? '')
  .map((b) => ({ ...b, at: stamp(b.at) })).filter((b) => !Number.isNaN(b.at));
/** Whose anything is, by the names and the beginnings on the disk. */
export const departmentsIn = (root: string): Departments => departmentsOf(namedIn(root), beginningsIn(root));

export const timeline = (root: string): Timeline => filmTree(root);

export function shotsOf(film: Timeline, path: string): string[] {
  return film.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots)
    .filter((s) => s.where.some((w) => holds(short(w), path))).map((s) => s.id);
}
