/** What the crew works on now: its own page of efforts where there is one, else what the board says. */
import { pages } from '../../shared/folders.ts';
import type { State } from '../../shared/types.ts';
import { effortsOf } from '../model/board-efforts.ts';
import { readBoard } from './board.ts';
import { readEfforts, type RawEffort } from './efforts.ts';
import { filmTree } from './film-tree.ts';
import { readNow } from './now.ts';
import { mtime, read } from './studio-disk.ts';
import { departmentIds } from './studio-facts.ts';

export function effortsIn(root: string, film?: Pick<State, 'waiting' | 'asks'>): RawEffort[] {
  const own = read(root, pages.efforts);
  if (own !== undefined) return readEfforts(own).items;
  const areas = filmTree(root).sections.flatMap((s) => s.scenes);
  const shots = areas.flatMap((a) => a.shots);
  const things = [...(film?.waiting ?? []).map((w) => w.thing), ...(film?.asks ?? []).map((a) => a.about)];
  return effortsOf({
    rows: readBoard(read(root, pages.board) ?? '').rows,
    next: readNow(read(root, pages.now) ?? '', mtime(root, pages.now)).next ?? [],
    waiting: things.filter((id): id is string => shots.some((s) => s.id === id)),
    shots, areas, departments: departmentIds(root),
  });
}
