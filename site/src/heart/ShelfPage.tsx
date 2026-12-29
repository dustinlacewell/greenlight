/** What you love: every piece with a heart, newest first. A film plays where it stands, its name opens its page, and its day leads to what happened on it. */
import { useEffect, useMemo, useState } from 'react';
import { Plate } from '../lines/Plate.tsx';
import { go, type Route } from '../route.ts';
import { AnyFile } from '../things/AnyFile.tsx';
import { useHere } from '../things/here.tsx';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { Link } from '../ui/Link.tsx';
import type { Place } from './hearts.ts';
import { onShelf, pieceOf, shelved, type Piece } from './shelf.ts';
import '../styles/shelf.css';

export const HEARTS = '/hearts';
const WHAT = { video: 'film', image: 'picture', audio: 'sound' };

const SceneMenu = ({ places, on, onPick }: { places: Place[]; on?: string; onPick: (id: string) => void }) => (
  <select className="shelf-menu" aria-label="Which scene" value={on ?? ''} onChange={(e) => onPick(e.target.value)}>
    <option value="">All scenes</option>
    {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
  </select>
);

/** Its scene, and the day on which it was judged. */
const Whence = ({ of }: { of: Piece }) => <small className="shelf-whence">{of.place && <span>{of.place}</span>}<Link to={of.to}>{of.day}</Link></small>;

function Card({ piece, plays, onPlay }: { piece: Piece; plays: boolean; onPlay: () => void }) {
  const { shown, kind, name, mtime } = piece;
  if (!shown) {
    return <li><p className="shelf-gone">This {WHAT[kind]} is not there any more.</p><b className="shelf-name">{name}</b><Whence of={piece} /></li>;
  }
  if (kind === 'audio') return <li><div className="shelf-sound"><AnyFile file={shown} v={mtime} as="row" says={name} /></div><Whence of={piece} /></li>;
  return (
    <li>
      <Plate shot={{ path: shown, kind, mtime }} name={name} width={960} plays={plays} onPlay={onPlay} />
      <OpenLink thing={fileThing(shown, { name })} className="shelf-name">{name}</OpenLink>
      <Whence of={piece} />
    </li>
  );
}

export function ShelfPage({ route }: { route: Route }) {
  const { film, index } = useHere();
  const [stood, setStood] = useState(film.hearts);
  useEffect(() => setStood((s) => onShelf(s, film.hearts)), [film.hearts]);
  const all = useMemo(() => stood.map((h) => pieceOf(h, film, index)), [stood, film, index]);
  const { pieces, places, on } = shelved(all, index, route.query.get('scene') ?? undefined);
  const [playing, setPlaying] = useState<string>();
  const pick = (id: string) => { setPlaying(undefined); go(id ? `${HEARTS}?scene=${encodeURIComponent(id)}` : HEARTS, true); };
  return (
    <div className="shelf-page">
      <header className="shelf-head" data-help="Everything you gave a heart, newest first. The menu shows only one scene.">
        <h1>What you love</h1>
        {places.length > 0 && <SceneMenu places={places} on={on} onPick={pick} />}
      </header>
      <div className="shelf-room" key={on ?? ''}>
        {pieces.length
          ? <ul className="shelf-grid">{pieces.map((p) => <Card key={p.key} piece={p} plays={playing === p.key} onPlay={() => setPlaying(p.key)} />)}</ul>
          : <p className="shelf-none">Press the heart on any picture, film or sound, and you find it here.</p>}
      </div>
    </div>
  );
}
