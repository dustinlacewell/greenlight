/**
 * "A stranger's thoughts": a film of this shot as somebody saw it who knows nothing of it. While the film waits for
 * the patron's own word the thoughts stay shut, so that they don't colour it.
 */
import { useCallback, useState } from 'react';
import type { Stranger, StrangerFilm } from '../../../server/read/stranger.ts';
import type { Shot } from '../../../shared/types.ts';
import { Icon } from '../../deck/icons.tsx';
import { go } from '../../route.ts';
import { nameOfFile } from '../../things/file-facts.ts';
import { useHere } from '../../things/here.tsx';
import { useToCard, useWaits } from '../../things/waits.ts';
import { Link } from '../../ui/Link.tsx';
import { PlayTab } from '../play/PlayTab.tsx';
import { useStudio } from '../studio/useStudio.ts';
import { strangerUrl, StrangerTab } from './StrangerTab.tsx';
import { Told } from './Told.tsx';
import { Watching } from './Watching.tsx';
import '../../styles/play-made.css';
import '../../styles/stranger.css';

function Shut({ card, onLook }: { card: string; onLook: () => void }) {
  const say = useToCard(card);
  return (
    <div className="st-shut">
      <p>A stranger has watched this. You can read it after you have said your word.</p>
      {say && <button className="st-say" onClick={say}>Say your word</button>}
      <button className="st-look" onClick={onLook}>Look anyway</button>
    </div>
  );
}

function OneFilm({ film, back }: { film: StrangerFilm; back: () => void }) {
  const waits = useWaits(film.path);
  const [looked, setLooked] = useState(false);
  return waits && !looked ? <Shut card={waits} onLook={() => setLooked(true)} /> : <><Watching film={film} back={back} />{film.sight && <Told sight={film.sight} />}</>;
}

/** `asked`: the film the page was opened for. */
export function StrangerPage({ shot, asked }: { shot: Shot; asked: string | null }) {
  const { film: state, index } = useHere();
  const { data, failed } = useStudio<Stranger>(strangerUrl(shot.id), state.title);
  const { data: made } = useStudio<{ has: boolean }>(`/api/studio/made/${encodeURIComponent(shot.id)}?has`);
  // Held as it was at the start: a film that is made again meanwhile must not stop the one that runs.
  const [held, setHeld] = useState<Stranger>();
  if (data && !held) setHeld(data);
  const back = useCallback(() => go(`/shot/${encodeURIComponent(shot.id)}`), [shot.id]);
  const films = held?.films ?? [];
  const at = Math.max(0, films.findIndex((f) => f.path === asked));
  const film = films[at];
  const called = (f: StrangerFilm) => nameOfFile(f.path, index).replace(/^Option \d+: /, '');
  const other = films.length > 1 ? films[(at + 1) % films.length] : undefined;
  return (
    <section className="play-made stranger" data-help="A film of this shot, and what somebody thought who knew nothing about it. Click a thought to go there.">
      {film ? <OneFilm key={film.path} film={film} back={back} /> : <p className="pm-none">{failed ? 'No stranger has watched this yet.' : 'Opening…'}</p>}
      <div className="pm-name st-name">
        <h1>{shot.name}</h1>
        {film?.earlier && <p>They saw an earlier version.</p>}
        {other && <p>{called(film)}<Link to={`/shot/${encodeURIComponent(shot.id)}?stranger=${encodeURIComponent(other.path)}`}>{called(other)} ›</Link></p>}
      </div>
      <nav className="pm-tabs shot-tabs">
        <Link to={`/shot/${encodeURIComponent(shot.id)}`}><Icon name="film" size={14} />Film</Link>
        {made?.has && <Link to={`/shot/${encodeURIComponent(shot.id)}?made`}><Icon name="made" size={14} />Made how</Link>}
        <PlayTab id={shot.id} />
        <StrangerTab id={shot.id} on />
      </nav>
      <button className="pm-back" aria-label="Back" onClick={back}>‹</button>
    </section>
  );
}
