/** What we own: every part that can be used again as a card, what the film uses first. The menu shows what one scene has. A press opens a part beside them. */
import type { Shelf, ShelfPart } from '../../../server/read/studio-shapes.ts';
import { go } from '../../route.ts';
import { Blank } from '../../screen/Blank.tsx';
import { Link } from '../../ui/Link.tsx';
import { PartHead } from '../../ui/PartHead.tsx';
import { SceneMenu } from '../../ui/SceneMenu.tsx';
import { ownedAt } from './address.ts';
import { Face } from './Face.tsx';
import { ownedIn } from './owned.ts';
import { PartCard } from './PartCard.tsx';
import { useStudio } from './useStudio.ts';

const One = ({ p, open, to }: { p: ShelfPart; open: boolean; to: string }) => (
  <li>
    <Link to={to} className={`ed-card own-part${open ? ' open' : ''}`} title={p.name} aria-current={open || undefined}>
      {p.proof ? <i><Face path={p.proof} v={p.mtime} width={480} /></i> : <Blank>{p.name}</Blank>}
      {p.proof && <p><b>{p.name}</b></p>}
    </Link>
  </li>
);

export function OwnedPage({ query, stamp }: { query: URLSearchParams; stamp: unknown }) {
  const { data, failed } = useStudio<Shelf>('/api/studio/shelf', stamp);
  const { groups, places, on, count } = ownedIn(data, query.get('scene') ?? undefined);
  const part = query.get('part') ?? undefined;
  return (
    <div data-help="The parts that can be used again, and which of them the film uses. A press opens one.">
      <PartHead name="What we own" count={count || undefined}><SceneMenu places={places} on={on} onPick={(id) => go(ownedAt(part, id), true)} /></PartHead>
      {!count && <p className="part-none">{data ? 'No part is on the shelf yet.' : failed ?? 'Opening…'}</p>}
      {groups.map((g) => (
        <section key={g.name} className="part-group">
          <h2>{g.name}</h2>
          <ul className="ed-set">{g.parts.map((p) => <One key={p.id} p={p} open={p.id === part} to={ownedAt(p.id, on)} />)}</ul>
        </section>
      ))}
      {part && <PartCard key={part} id={part} name={data?.parts.find((p) => p.id === part)?.name} stamp={stamp} close={ownedAt(undefined, on)} />}
    </div>
  );
}
