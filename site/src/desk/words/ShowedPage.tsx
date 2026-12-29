/** What you showed us: every picture and link they brought as a card, the newest first, and the form to bring another. */
import type { PartProps } from '../../library/part.ts';
import { RefCard } from '../../refs/RefCard.tsx';
import { useRow } from '../../things/along.ts';
import { PartHead } from '../../ui/PartHead.tsx';
import { SayBeside, SayButton } from './SayBeside.tsx';

const AT = '/words/showed';

export function ShowedPage({ film, index, route, steering }: PartProps) {
  const all = film.references;
  useRow(all.flatMap((r) => (r.picture && !r.dropped ? [r.picture] : [])));
  return (
    <div data-help="Pictures and links you brought, newest first, and what the crew used them for.">
      <PartHead name="What you showed us" count={all.filter((r) => !r.dropped).length || undefined}><SayButton at={AT} name="Show us something" /></PartHead>
      {all.length ? <ul className="ed-set">{all.map((r) => <li key={r.page}><RefCard reference={r} index={index} steering={steering} /></li>)}</ul>
        : <p className="part-none">You have shown us nothing yet.</p>}
      <SayBeside film={film} index={index} route={route} at={AT} name="Show us something" first="picture" />
    </div>
  );
}
