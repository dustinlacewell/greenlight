/** Which departments there are, and which shots of the film a piece of work was made for. */
import { DIR, short } from '../../shared/folders.ts';
import { filmTree } from './film-tree.ts';
import { holds } from './made-shot.ts';
import { list, read } from './studio-disk.ts';
import type { Timeline } from '../../../core/formats/timeline.ts';

export const departmentIds = (root: string): string[] =>
  list(root, DIR.departments).folders.filter((f) => list(root, `${DIR.departments}/${f}`).files.includes('department.md'));

export const timeline = (root: string): Timeline => filmTree(root);

export function shotsOf(film: Timeline, path: string): string[] {
  return film.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots)
    .filter((s) => s.where.some((w) => holds(short(w), path))).map((s) => s.id);
}
