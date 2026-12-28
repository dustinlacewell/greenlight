/**
 * How it was made: every shot that has something behind it, one row each, with the three ways to look behind it in
 * columns. On a phone the three stand under the shot, each with its own name.
 */
import type { MadeRow } from '../../../server/read/made-list.ts';
import type { MadePic } from '../../../server/model/made-types.ts';
import type { Shot, State } from '../../../shared/types.ts';
import { frontOf } from '../../film/front.ts';
import type { Index } from '../../film-index.ts';
import { useToCard, useWaits } from '../../things/waits.ts';
import { Link } from '../../ui/Link.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { Thumb } from '../../ui/Thumb.tsx';
import { useStudio } from '../studio/useStudio.ts';
import { draftsLine, madeLine, thoughtsLine } from './behind.ts';
import { Pic } from './Pic.tsx';
import '../../styles/made-list.css';

const HEADS = { made: 'Made how', play: 'Play how it was made', watched: "A stranger's thoughts" };

function Way({ name, to, pic, children }: { name: string; to: string; pic?: MadePic; children: string }) {
  return (
    <Link to={to} className="ml-way" title={children}>
      {pic && <span className="ml-pic"><Pic pic={pic} /></span>}
      <b>{name}</b>
      <span className="ml-line">{children}</span>
    </Link>
  );
}

/** While the film waits for their word, the thoughts stay shut: they would colour it. */
function Watched({ shot, film }: { shot: string; film: NonNullable<MadeRow['watched']>[number] }) {
  const waits = useWaits(film.path);
  const judge = useToCard(waits);
  if (!waits) return <Way name={HEADS.watched} to={`/shot/${encodeURIComponent(shot)}?stranger=${encodeURIComponent(film.path)}`} pic={{ path: film.path, mtime: film.mtime, film: true }}>{thoughtsLine(film)}</Way>;
  return <button className="ml-way ml-shut" onClick={judge} disabled={!judge}><b>{HEADS.watched}</b><span className="ml-line">This opens after you judge the film.</span></button>;
}

function Row({ film, row, shot, scene }: { film: State; row: MadeRow; shot: Shot; scene?: string }) {
  const to = `/shot/${encodeURIComponent(shot.id)}`;
  return (
    <li className="ml-row">
      <Link to={to} className="ml-shot">
        <Thumb media={frontOf(film, shot)} />
        <span><b>{shot.name}</b>{scene && <small>{scene}</small>}</span>
      </Link>
      <div>{row.made && <Way name={HEADS.made} to={`${to}?made`} pic={row.made.pic}>{madeLine(row.made)}</Way>}</div>
      <div>{row.play && <Way name={HEADS.play} to={`${to}?play`} pic={row.play.pic}>{draftsLine(row.play.drafts)}</Way>}</div>
      <div>{row.watched && <Watched shot={shot.id} film={row.watched[0]} />}</div>
    </li>
  );
}

export function MadeList({ film, index }: { film: State; index: Index }) {
  const { data, failed } = useStudio<MadeRow[]>('/api/made-list', film);
  const rows = (data ?? []).flatMap((row) => { const shot = index.shot(row.shot); return shot ? [{ row, shot }] : []; });
  return (
    <Panel main name="How it was made" icon="made" className="made-list" count={data ? rows.length : undefined}
      help="Every shot that has something behind it. Open how it was made, watch its drafts one after the other, or read what somebody thought who knew nothing about it.">
      {!data ? <p className="ml-none">{failed ?? 'Opening…'}</p>
        : !rows.length ? <p className="ml-none">No shot has anything behind it yet. As soon as the crew has made the first drafts of a shot, it stands here.</p> : (
          <>
            <div className="ml-heads" aria-hidden="true"><span>Shot</span>{Object.values(HEADS).map((h) => <span key={h}>{h}</span>)}</div>
            <ul className="ml-rows">{rows.map(({ row, shot }) => <Row film={film} key={shot.id} row={row} shot={shot} scene={index.sceneOf(shot.id)?.name} />)}</ul>
          </>
        )}
    </Panel>
  );
}
