/** How it was made: a card for every shot that has something behind it, and under it the ways to look behind it. */
import type { MadeRow } from '../../../server/read/made-list.ts';
import type { Shot, State } from '../../../shared/types.ts';
import { frontOf } from '../../film/front.ts';
import type { Index } from '../../film-index.ts';
import { go } from '../../route.ts';
import { Blank } from '../../screen/Blank.tsx';
import { Card } from '../../screen/Card.tsx';
import { useToCard, useWaits } from '../../things/waits.ts';
import { Link } from '../../ui/Link.tsx';
import { PartHead } from '../../ui/PartHead.tsx';
import { useStudio } from '../studio/useStudio.ts';
import { draftsLine, madeLine, thoughtsLine } from './behind.ts';
import '../../styles/made-list.css';

const THOUGHTS = "A stranger's thoughts";

/** While the film waits for their word, the thoughts stay shut: they would colour it. */
function Watched({ shot, film }: { shot: string; film: NonNullable<MadeRow['watched']>[number] }) {
  const waits = useWaits(film.path);
  const judge = useToCard(waits);
  if (!waits) return <Link to={`/shot/${encodeURIComponent(shot)}?stranger=${encodeURIComponent(film.path)}`} title={thoughtsLine(film)}>{THOUGHTS}</Link>;
  return <button type="button" onClick={judge} disabled={!judge} title="This opens after you judge the film.">{THOUGHTS}<small>after you judge it</small></button>;
}

function One({ film, row, shot, scene }: { film: State; row: MadeRow; shot: Shot; scene?: string }) {
  const to = `/shot/${encodeURIComponent(shot.id)}`;
  const front = frontOf(film, shot);
  return (
    <li>
      {front ? <Card media={front} name={shot.name} title={scene ? `${scene}: ${shot.name}` : shot.name} onOpen={() => go(to)} />
        : <Link to={to} className="ed-card"><Blank>{shot.name}</Blank></Link>}
      <ul className="ml-ways">
        {row.made && <li><Link to={`${to}?made`} title={madeLine(row.made)}>Made how</Link></li>}
        {row.play && <li><Link to={`${to}?play`} title={draftsLine(row.play.drafts)}>Play its drafts<small>{row.play.drafts}</small></Link></li>}
        {row.watched && <li><Watched shot={shot.id} film={row.watched[0]} /></li>}
      </ul>
    </li>
  );
}

export function MadeList({ film, index }: { film: State; index: Index }) {
  const { data, failed } = useStudio<MadeRow[]>('/api/made-list', film);
  const rows = (data ?? []).flatMap((row) => { const shot = index.shot(row.shot); return shot ? [{ row, shot }] : []; });
  return (
    <div data-help="Every shot that has something behind it. Open how it was made, watch its drafts one after the other, or read what somebody thought who knew nothing about it.">
      <PartHead name="How it was made" count={rows.length || undefined} />
      {rows.length ? <ul className="ed-set">{rows.map(({ row, shot }) => <One film={film} key={shot.id} row={row} shot={shot} scene={index.sceneOf(shot.id)?.name} />)}</ul>
        : <p className="part-none">{data ? 'No shot has anything behind it yet.' : failed ?? 'Opening…'}</p>}
    </div>
  );
}
