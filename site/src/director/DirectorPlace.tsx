/** The director: the talk with them, and beside it what was said and shown before, with what came of it. */
import { useCounts } from '../desk/useCounts.ts';
import { wordShelfAt, WORD_SHELVES, type PartProps } from '../desk/shelves.ts';
import { SaidPage } from '../desk/words/SaidPage.tsx';
import { ShowedPage } from '../desk/words/ShowedPage.tsx';
import type { ColumnRow } from '../ui/Column.tsx';
import { Parts } from '../ui/Parts.tsx';
import { DIRECTOR } from './address.ts';
import { DirectorPage } from './DirectorPage.tsx';

const TALK: ColumnRow = { id: 'talk', to: DIRECTOR, name: 'Talk' };

export function DirectorPlace(props: PartProps) {
  const { film, index, route, steering } = props;
  const on = wordShelfAt(route);
  const news = useCounts().director;
  const more = { said: { news }, showed: { count: film.references.filter((r) => !r.dropped).length } };
  const rows = [TALK, ...WORD_SHELVES.map((s) => ({ ...s, ...more[s.id] }))];
  const given = { film, index, route, steering };
  return (
    <Parts name="Director" rows={rows} on={on ?? 'talk'} whole={!on} help="The talk with the director, and all you said and showed before.">
      {on === 'said' ? <SaidPage {...given} /> : on === 'showed' ? <ShowedPage {...given} /> : <DirectorPage route={route} />}
    </Parts>
  );
}
