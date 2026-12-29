/** One picture or film of a mosaic, with its heart, its way to the large view, and its words beneath. */
import type { FilmInfo } from '../../shared/types.ts';
import type { Shown } from '../../shared/embeds.ts';
import { thumbUrl } from '../api.ts';
import { useFacts } from '../deck/useFacts.ts';
import { Icon } from '../deck/icons.tsx';
import { HeartOver } from '../heart/Heart.tsx';
import { useShowing } from '../shot/away.ts';
import { kindOfPath } from '../shot/kind.ts';
import { secondOn } from '../shot/on-screen.ts';
import { Playing, quietOthers } from '../shot/Playing.tsx';
import { mediaOf, nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { open } from '../things/open.ts';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { length } from '../ui/format.ts';
import { learnShape } from './shapes.ts';

interface Props { one: Shown; name?: string; shape: number; /** as wide as it stands, in px */ width: number; playing: boolean; onPlay: () => void; onShape: () => void; onGone: () => void }

/** longer words are for beneath the picture, not for its name */
const LONG = 60;
const stillOf = ({ file, at }: Shown, width: number) =>
  at !== undefined && kindOfPath(file) === 'video' ? `/api/frame?p=${encodeURIComponent(file)}&s=${at.toFixed(3)}` : thumbUrl(file, undefined, width * devicePixelRatio > 780 ? 1280 : width * devicePixelRatio > 360 ? 780 : 360);

export function Tile({ one, name, shape, width, playing, onPlay, onShape, onGone }: Props) {
  const { index } = useHere();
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
  const sign = film && <><span className="mosaic-play"><Icon name="play" size={24} /></span>{facts && <time>{length(facts.seconds)}</time>}</>;
  const large = () => { const second = secondOn(file) ?? at; quietOthers(); open(fileThing(file, { at: second, name: called })); };
  return (
    <figure className={`mosaic-tile${playing ? ' is-playing' : ''}`}>
      <div className="mosaic-screen" style={{ aspectRatio: shape }}>
        {playing ? <Playing className="mosaic-video" file={file} start={at} poster={stillOf(one, width)} onGone={onGone} />
          : film && here ? <button type="button" className="mosaic-face" aria-label={`Play ${spoken}`} onClick={onPlay}>{still}{sign}</button>
            : <OpenLink className="mosaic-face" thing={thing} aria-label={`Open ${spoken} large`}>{still}{sign}</OpenLink>}
        {film && here && <button type="button" className="mosaic-large" aria-label={`Open ${spoken} large`} title="Open it large" onClick={large}><span><Icon name="full" size={18} /></span></button>}
        <HeartOver file={file} name={called} />
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
