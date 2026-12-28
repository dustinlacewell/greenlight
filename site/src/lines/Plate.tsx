/** One picture or film in a line: a picture opens as itself, a film plays where it stands, with the site's own player. */
import type { Shot } from '../../shared/effort.ts';
import { HeartOn } from '../heart/Heart.tsx';
import { AnyFile } from '../things/AnyFile.tsx';
import { useHere } from '../things/here.tsx';
import { mediaOf, nameOfFile } from '../things/file-facts.ts';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { Player } from '../shot/Player.tsx';
import { FilmLength } from '../ui/FilmLength.tsx';
import { Thumb } from '../ui/Thumb.tsx';

/** `plays`: this film is the one that plays now. `name`: what the page calls it, where that is not its own name. */
interface Props { shot: Shot; name?: string; width: number; plays?: boolean; onPlay?: () => void }

export function Plate({ shot, name: called, width, plays, onPlay }: Props) {
  const { film, index } = useHere();
  if (shot.kind === 'audio') return <AnyFile file={shot.path} v={shot.mtime} as="row" says={called} />;
  const name = called ?? nameOfFile(shot.path, index);
  if (shot.kind === 'image' || !onPlay) {
    return (
      <HeartOn file={shot.path} name={name}>
        <OpenLink thing={fileThing(shot.path, { name: called })} className="plate" title={name} aria-label={name}>
          <Thumb path={shot.path} v={shot.mtime} width={width} />
          {shot.kind === 'video' && <FilmLength path={shot.path} />}
        </OpenLink>
      </HeartOn>
    );
  }
  if (plays) return <div className="plate-plays"><Player media={mediaOf(shot.path, index, shot.mtime)} notes={[]} start={0} /></div>;
  return (
    <HeartOn file={shot.path} name={name}>
      <button type="button" className="plate" title={`Play ${name}`} aria-label={`Play ${name}`} onClick={onPlay}>
        <Thumb path={shot.path} v={shot.mtime} width={width} />
        <FilmLength path={shot.path} />
      </button>
    </HeartOn>
  );
}
