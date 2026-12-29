/** What we know, as a part of the Library: all fields as cards, and behind each its finds and its pages. */
import type { Fields } from '../../server/departments/shapes.ts';
import { PartHead } from '../ui/PartHead.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { Crumbs } from './Crumbs.tsx';
import { door, useDoor } from './data.ts';
import { ResearchMain } from './Main.tsx';
import { KNOWN } from './names.ts';
import { Results } from './Results.tsx';
import { SearchField } from './SearchField.tsx';
import { useStands, useStepUp } from './useStands.ts';
import './departments.css';
import './reading/reading.css';

export function KnownPart() {
  const stands = useStands();
  const { at, words } = stands;
  const phone = usePhone();
  const fields = useDoor<Fields>(door.research).got?.fields;
  useStepUp(stands);
  return (
    <div className="dp">
      <Crumbs at={at} words={words} nameOf={(id) => fields?.find((f) => f.id === id)?.name ?? ''} phone={phone} />
      {(words || !at.rest) && <PartHead name={KNOWN} count={fields?.length || undefined}>{phone && <SearchField dept="research" words={words} label="Search all of this" />}</PartHead>}
      {words ? <Results words={words} of="the whole house" /> : <ResearchMain at={at} />}
    </div>
  );
}
