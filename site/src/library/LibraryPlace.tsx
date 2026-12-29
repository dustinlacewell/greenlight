/** The Library: its parts in a column, and the one that is open beside it, a card for each thing in it. On a phone the parts come first. */
import type { ReactNode } from 'react';
import { KnownPart } from '../departments/KnownPart.tsx';
import { SearchField } from '../departments/SearchField.tsx';
import { KnownFields } from '../departments/Side.tsx';
import { BetsPage } from '../desk/bet/BetsPage.tsx';
import { MadeList } from '../desk/made/MadeList.tsx';
import { OwnedPage } from '../desk/studio/OwnedPage.tsx';
import { TalksPage } from '../desk/studio/TalksPage.tsx';
import { useCounts } from '../desk/useCounts.ts';
import { SaidPage } from '../desk/words/SaidPage.tsx';
import { ShowedPage } from '../desk/words/ShowedPage.tsx';
import { LovedPage } from '../heart/LovedPage.tsx';
import type { State } from '../../shared/types.ts';
import { address } from '../route.ts';
import { Column, Room, Rows, type ColumnRow } from '../ui/Column.tsx';
import { Link } from '../ui/Link.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { LIBRARY } from './address.ts';
import type { PartProps } from './part.ts';
import { listAt, shelfAt, SHELVES, type ShelfId } from './rows.ts';

const OPEN: Record<ShelfId, (p: PartProps) => ReactNode> = {
  hearts: ({ route }) => <LovedPage route={route} />,
  said: SaidPage,
  showed: ShowedPage,
  eye: ({ film }) => <BetsPage film={film} />,
  made: ({ film, index }) => <MadeList film={film} index={index} />,
  owned: ({ route, film }) => <OwnedPage query={route.query} stamp={film} />,
  known: () => <KnownPart />,
  talks: ({ route, film }) => <TalksPage query={route.query} stamp={film} />,
};

/** With what is known without asking the server for a whole part. */
function useRows(film: State, on?: ShelfId): ColumnRow[] {
  const news = useCounts().library;
  const more: Partial<Record<ShelfId, Partial<ColumnRow>>> = {
    hearts: { count: film.hearts.length },
    said: { news },
    showed: { count: film.references.filter((r) => !r.dropped).length },
    known: { under: on === 'known' && <KnownFields /> },
  };
  return SHELVES.map((s) => ({ ...s, ...more[s.id] }));
}

export function LibraryPlace(props: PartProps) {
  const { route, film } = props;
  const phone = usePhone();
  const on = shelfAt(route)!;
  const rows = useRows(film, phone ? undefined : on);
  const at = listAt(address());
  // What we know is sought through; a word typed anywhere in the Library opens it there.
  const words = on === 'known' ? route.query.get('q')?.trim() ?? '' : '';
  const search = <SearchField dept="research" words={words} label={`Search ${on === 'known' ? 'all of this' : 'what we know'}`} />;
  if (phone && route.view === 'library') return <Room at={at}><h1 className="col-name">Library</h1>{search}<Rows rows={rows} /></Room>;
  const Part = OPEN[on];
  // What we know has pages of its own below it: there the way back leads one step up (departments/Crumbs.tsx).
  if (phone) return <Room at={at}>{on !== 'known' && <Link to={LIBRARY} className="col-back">Library</Link>}<Part key={on} {...props} /></Room>;
  return <Room at={at} side={<Column name="Library" search={search} rows={rows} on={on} help="Everything we keep. Press a part to open it beside this." />}><Part key={on} {...props} /></Room>;
}
