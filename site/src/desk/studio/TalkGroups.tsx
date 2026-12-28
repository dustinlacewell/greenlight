/** All talks under the scene or place they worked on, the one worked on last first; each group folded. */
import { useState } from 'react';
import type { StudioTalk } from '../../../shared/types.ts';
import { when } from '../../ui/format.ts';
import { byPlace } from './by-place.ts';
import { stamp } from './talk-facts.ts';
import { TalkRows } from './TalkRows.tsx';

export function TalkGroups({ talks, open, at }: { talks: StudioTalk[]; open?: string; at: (page: string) => string }) {
  const [shown, setShown] = useState(() => new Set(talks.filter((t) => t.path === open).map((t) => t.place.key)));
  const flip = (key: string) => setShown((was) => {
    const next = new Set(was);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  if (!talks.length) return <p className="nothing-yet">No talks.</p>;
  return byPlace(talks).map((g) => {
    const on = shown.has(g.key);
    return (
      <section key={g.key} className="studio-group">
        <button aria-expanded={on} onClick={() => flip(g.key)}>
          <i>{on ? '▾' : '▸'}</i>
          <b>{g.title}</b>
          <span>{g.talks.length} {g.talks.length === 1 ? 'talk' : 'talks'}</span>
          <time>{when(stamp(g.talks[0].start))}</time>
        </button>
        {on && <TalkRows talks={g.talks} open={open} at={at} />}
      </section>
    );
  });
}
