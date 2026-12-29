/** All departments as cards, and the lists they keep together: one of them stands, their names beside it. */
import type { ReactNode } from 'react';
import { CREW_SHELVES, type CrewShelf, type PartProps } from '../desk/shelves.ts';
import { BetsPage } from '../desk/bet/BetsPage.tsx';
import { MadeList } from '../desk/made/MadeList.tsx';
import { OwnedPage } from '../desk/studio/OwnedPage.tsx';
import { TalksPage } from '../desk/studio/TalksPage.tsx';
import { Parts } from '../ui/Parts.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { DEPARTMENTS } from './address.ts';
import { AllRooms } from './AllRooms.tsx';
import { KnownPart } from './KnownPart.tsx';
import { SearchField } from './SearchField.tsx';
import { KnownFields } from './Side.tsx';
import { useStands } from './useStands.ts';

const ALL = { id: 'all', to: DEPARTMENTS, name: 'All departments' };
const OPEN: Record<CrewShelf, (p: PartProps) => ReactNode> = {
  known: () => <KnownPart />,
  owned: ({ route, film }) => <OwnedPage query={route.query} stamp={film} />,
  made: ({ film, index }) => <MadeList film={film} index={index} />,
  talks: ({ route, film }) => <TalksPage query={route.query} stamp={film} />,
  eye: ({ film }) => <BetsPage film={film} />,
};

export function House({ on, ...props }: PartProps & { on?: CrewShelf }) {
  const phone = usePhone();
  const { at, words: sought } = useStands();
  const words = props.route.view === 'departments' ? sought : '';
  const rows = [ALL, ...CREW_SHELVES.map((s) => (s.id === 'known' && on === 'known' && !phone ? { ...s, under: <KnownFields /> } : s))];
  const Part = on && OPEN[on];
  return (
    <Parts name="Departments" rows={rows} on={on ?? (words ? undefined : 'all')} below={on === 'known' && !!at.rest} search={<SearchField words={words} label="Search all they know" />}
      help="The departments, and what they keep together. Press a name to open it beside this.">
      {Part ? <Part key={on} {...props} /> : <div className="dp"><AllRooms name={ALL.name} /></div>}
    </Parts>
  );
}
