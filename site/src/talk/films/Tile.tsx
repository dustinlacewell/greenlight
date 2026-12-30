/** One picture or film of a mosaic: the small keys on it, its words beneath, and while it plays its bar of keys. */
import { useRef, useState } from 'react';
import type { FilmInfo } from '../../../shared/types.ts';
import type { Shown } from '../../../shared/embeds.ts';
import { thumbUrl } from '../../api.ts';
import { useFacts } from '../../deck/useFacts.ts';
import { Cap } from '../../console/Cap.tsx';
import { Deck } from '../../console/film/Deck.tsx';
import { FaceKey } from '../../console/FaceKey.tsx';
import { toggle } from '../../console/film/reel.ts';
import { useShowing } from '../../shot/away.ts';
import { kindOfPath } from '../../shot/kind.ts';
import { secondOn } from '../../shot/on-screen.ts';
import { Playing, quietOthers } from '../../shot/Playing.tsx';
import { mediaOf, nameOfFile } from '../../things/file-facts.ts';
import { useHere } from '../../things/here.tsx';
import { open } from '../../things/open.ts';
import { OpenLink } from '../../things/OpenLink.tsx';
import { fileThing } from '../../things/thing.ts';
import { length } from '../../ui/format.ts';
import { OverKeys } from './OverKeys.tsx';
import { learnShape } from '../../mosaic/shapes.ts';

interface Props { one: Shown; name?: string; shape: number; /** as wide as it stands, in px */ width: number; playing: boolean; onPlay: () => void; onShape: () => void; onGone: () => void }

/** longer words are for beneath the picture, not for its name */
const LONG = 60;
const stillOf = ({ file, at }: Shown, width: number) =>
  at !== undefined && kindOfPath(file) === 'video' ? `/api/frame?p=${encodeURIComponent(file)}&s=${at.toFixed(3)}` : thumbUrl(file, undefined, width * devicePixelRatio > 780 ? 1280 : width * devicePixelRatio > 360 ? 780 : 360);

export function Tile({ one, name, shape, width, playing, onPlay, onShape, onGone }: Props) {
  const { index } = useHere();
  const stage = useRef<HTMLDivElement>(null);
  const [reel, setReel] = useState<HTMLVideoElement | null>(null);
  const { file, at, caption } = one;
  const film = kindOfPath(file) === 'video';
  // From outside a film is watched on YouTube, in the large view.
  const here = useShowing()(mediaOf(file, index)).how === 'file';
  const facts = useFacts<FilmInfo>('film', film ? file : undefined);
  const called = name ?? (caption && caption.length <= LONG ? caption : undefined);
  const spoken = called ?? nameOfFile(file, index);
  const thing = fileThing(file, { at, name: called });
  const still = (
    <img src={stillOf(one, width)} alt={caption ?? spoken} loading="lazy" decoding="async" onError={onGone}
      onLoad={(e) => { if (learnShape(file, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)) onShape(); }} />
  );
  const large = () => { const second = secondOn(file) ?? at; quietOthers(); open(fileThing(file, { at: second, name: called })); };
  return (
    <figure className={`dt-mosaic-tile${playing ? ' is-playing' : ''}`}>
      <div className="film-stage" ref={stage}>
        <div className="dt-mosaic-screen" style={{ aspectRatio: shape }} onClick={(e) => { if (reel && e.target === reel) toggle(reel); }}>
          {playing ? <Playing className="dt-mosaic-video" file={file} start={at} poster={stillOf(one, width)} onGone={onGone} onReel={setReel} />
            : film && here ? <FaceKey className="dt-mosaic-face" aria-label={`Play ${spoken}`} onClick={onPlay} over={still} sign="play" signSize={13}>{facts && length(facts.seconds)}</FaceKey>
              : <OpenLink className="dt-mosaic-face" thing={thing} aria-label={`Open ${spoken} large`}>{still}{film && <span className="key is-worn"><Cap sign="play" signSize={13}>{facts && length(facts.seconds)}</Cap></span>}</OpenLink>}
          <OverKeys file={file} name={spoken} onLarge={film && here ? large : undefined} />
        </div>
        {playing && <Deck of={reel} stage={stage} seconds={facts?.seconds} />}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
