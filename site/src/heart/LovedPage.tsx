/** Loved: every piece with a heart as a card, the newest first. */
import { useEffect, useMemo, useState } from 'react';
import { address, go, type Route } from '../route.ts';
import { Blank } from '../screen/Blank.tsx';
import { useRow } from '../things/along.ts';
import { FileCard } from '../things/FileCard.tsx';
import { useHere } from '../things/here.tsx';
import { Room } from '../ui/Column.tsx';
import { PartHead } from '../ui/PartHead.tsx';
import { SceneMenu } from '../ui/SceneMenu.tsx';
import { HEARTS } from './address.ts';
import { onShelf, pieceOf, shelved, type Piece } from './shelf.ts';

const WHAT = { video: 'film', image: 'picture', audio: 'sound' };

const One = ({ of: { shown, mtime, kind, name, place } }: { of: Piece }) => (shown ? <FileCard file={shown} mtime={mtime} name={name} of={place} />
  : <div className="ed-card gone"><Blank>This {WHAT[kind]} is not there any more.</Blank><p><b title={name}>{name}</b></p></div>);

export function LovedPage({ route }: { route: Pick<Route, 'query'> }) {
  const { film, index } = useHere();
  const [stood, setStood] = useState(film.hearts);
  useEffect(() => setStood((s) => onShelf(s, film.hearts)), [film.hearts]);
  const all = useMemo(() => stood.map((h) => pieceOf(h, film, index)), [stood, film, index]);
  const { pieces, places, on } = shelved(all, index, route.query.get('scene') ?? undefined);
  useRow(pieces.flatMap((p) => p.shown ?? []));
  return (
    <Room at={address()}><div data-help="Everything you gave a heart, newest first. The menu shows only one scene.">
      <PartHead name="Loved" count={pieces.length || undefined}>
        <SceneMenu places={places} on={on} onPick={(id) => go(id ? `${HEARTS}?scene=${encodeURIComponent(id)}` : HEARTS, true)} />
      </PartHead>
      {pieces.length ? <ul className="ed-set loved">{pieces.map((p) => <li key={p.key}><One of={p} /></li>)}</ul>
        : <p className="part-none">Press the heart on any picture, film or sound, and you find it here.</p>}
    </div></Room>
  );
}
