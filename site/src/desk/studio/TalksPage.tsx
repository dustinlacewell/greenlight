/** Every talk, newest first, with a field to search titles and words; the chosen one opens beside the list. */
import { useEffect, useState } from 'react';
import type { StudioTalks } from '../../../shared/types.ts';
import { go } from '../../route.ts';
import { Panel } from '../../ui/Panel.tsx';
import { talksAt } from './address.ts';
import { Reader } from './Reader.tsx';
import { TalkGroups } from './TalkGroups.tsx';
import { TalkRows } from './TalkRows.tsx';
import { useStudio } from './useStudio.ts';
import { Waiting } from './Waiting.tsx';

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
    <div className={`studio-split${page ? ' reading' : ''}`}>
      <Panel main name="All talks" icon="words" count={count} className="studio-list" help="Every talk between the director and a maker. Type to search.">
        <div className="studio-search">
          <input type="search" value={typed} placeholder="Search the talks" aria-label="Search the talks" data-hold={typed ? '' : undefined}
            onChange={(e) => setTyped(e.target.value)} />
        </div>
        {!data ? <Waiting failed={failed} />
          : data.talks.length === 0 && q ? <p className="nothing-yet">No talk has “{q}”.</p>
            : q ? <TalkRows talks={data.talks} open={page} at={(p) => talksAt(p, q)} />
              : <TalkGroups talks={data.talks} open={page} at={(p) => talksAt(p, q)} />}
      </Panel>
      {page ? <Reader path={page} close={talksAt(undefined, q)} stamp={stamp} />
        : <p className="studio-pick">Pick a talk at the left.</p>}
    </div>
  );
}
