/** The film at the top of Home: a window for each scene, as wide as the scene is long, lit where there is film of it; and the way to watch what there is. */
import { thumbUrl } from '../api.ts';
import { reelOf, secondsOf } from '../film/reel.ts';
import { Icon } from '../deck/icons.tsx';
import { play } from '../play/open.ts';
import { useHere } from '../things/here.tsx';
import { length } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { windowsOf } from './windows.ts';

export function Windows() {
  const { film, index } = useHere();
  const windows = windowsOf(film);
  if (!windows.length) return null;
  const reel = reelOf(index.scenes);
  const long = secondsOf(reel);
  return (
    <section className="hm-film" aria-label="The film">
      <div className="hm-windows">
        {windows.map((w) => (
          <Link key={w.id} to={index.href(w.id)} className={w.lit ? 'lit' : w.picture ? 'still' : 'dark'} style={{ flexGrow: Math.max(w.seconds, 30) }}
            title={`${w.name}${w.lit ? '' : ', no film yet'}`}>
            <span>{w.picture && w.picture.kind !== 'audio' && <img src={thumbUrl(w.picture.path, w.picture.mtime, 360)} alt="" decoding="async" />}</span>
            <small>{w.name}</small>
          </Link>
        ))}
      </div>
      {reel.clips.length > 0 && <button type="button" className="hm-watch" onClick={play}><Icon name="play" size={16} />Play the film{long === undefined ? '' : ` ${length(long)}`}</button>}
    </section>
  );
}
