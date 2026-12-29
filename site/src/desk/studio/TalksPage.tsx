/** Every talk, newest first, with a field to search titles and words; the chosen one opens beside the list. */
import { useEffect, useState } from 'react';
import type { StudioTalks } from '../../../shared/types.ts';
import { go } from '../../route.ts';
import { PartHead } from '../../ui/PartHead.tsx';
import { talksAt } from './address.ts';
import { Reader } from './Reader.tsx';
import { TalkGroups } from './TalkGroups.tsx';
import { TalkRows } from './TalkRows.tsx';
import { useStudio } from './useStudio.ts';

export function TalksPage({ query, stamp }: { query: URLSearchParams; stamp: unknown }) {
  const q = query.get('q') ?? '';
  const page = query.get('page') ?? undefined;
  const [typed, setTyped] = useState(q);
  useEffect(() => setTyped(q), [q]);
  // The address follows the typing after a short rest, so that it is not asked at every letter.
  useEffect(() => {
    if (typed === q) return;
    const due = setTimeout(() => go(talksAt(page, typed), true), 250);
    return () => clearTimeout(due);
  }, [typed, q, page]);
  const { data, failed } = useStudio<StudioTalks>(`/api/studio/talks?q=${encodeURIComponent(q)}`, stamp);
  const count = !data ? undefined : q ? `${data.talks.length} of ${data.all}` : data.all;
  return (
    <div data-help="Every talk between the director and a maker. Type to search.">
      <PartHead name="All talks" count={count || undefined}>
        <input type="search" value={typed} placeholder="Search the talks" aria-label="Search the talks" data-hold={typed ? '' : undefined} onChange={(e) => setTyped(e.target.value)} />
      </PartHead>
      {!data ? <p className="part-none">{failed ?? 'Opening…'}</p>
        : !data.talks.length ? <p className="part-none">{q ? `No talk has “${q}”.` : 'No talks yet.'}</p>
          : q ? <div className="talk-found"><TalkRows talks={data.talks} open={page} at={(p) => talksAt(p, q)} /></div>
            : <TalkGroups talks={data.talks} open={page} at={(p) => talksAt(p, q)} />}
      {page && <Reader key={page} path={page} close={talksAt(undefined, q)} stamp={stamp} />}
    </div>
  );
}
