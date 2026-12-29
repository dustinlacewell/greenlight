/** What the crew works on now: what the board says, told in the words of the crew's own page of efforts where there is one. */
import { pages } from '../../shared/folders.ts';
import type { State } from '../../shared/types.ts';
import { effortsOf, withBoard } from '../model/board-efforts.ts';
import { readBoard } from './board.ts';
import { readEfforts, type RawEffort } from './efforts.ts';
import { filmTree } from './film-tree.ts';
import { readNow } from './now.ts';
import { mtime, read } from './studio-disk.ts';
import { departmentIds } from './studio-facts.ts';

export function effortsIn(root: string, film?: Pick<State, 'waiting' | 'asks'>): RawEffort[] {
  const areas = filmTree(root).sections.flatMap((s) => s.scenes);
  const shots = areas.flatMap((a) => a.shots);
  const things = [...(film?.waiting ?? []).map((w) => w.thing), ...(film?.asks ?? []).map((a) => a.about)];
  const facts = {
    rows: readBoard(read(root, pages.board) ?? '').rows,
    next: readNow(read(root, pages.now) ?? '', mtime(root, pages.now)).next ?? [],
    waiting: things.filter((id): id is string => shots.some((s) => s.id === id)),
    shots, areas, departments: departmentIds(root),
  };
  const own = read(root, pages.efforts);
  return own === undefined ? effortsOf(facts) : withBoard(readEfforts(own).items, facts);
}
