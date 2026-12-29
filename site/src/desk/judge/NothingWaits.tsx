/** The quiet desk: nothing to judge, what comes next with its hour, and the two ways on. */
import type { State } from '../../../shared/types.ts';
import { Icon } from '../../deck/icons.tsx';
import type { Index } from '../../film-index.ts';
import { play } from '../../play/open.ts';
import { reelHere } from '../../play/playable.ts';
import { useNow } from '../../ui/useNow.ts';
import { hour } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { comingNext } from './coming-next.ts';

export function NothingWaits({ film, index }: { film: State; index: Index }) {
  const now = useNow();
  const line = film.now?.making?.slice().sort((a, b) => (a.until ?? 0) - (b.until ?? 0))[0];
  const next = line && comingNext(line, now, index);
  return (
    <div className="nothing-waits">
      <p className="big">Nothing waits for you.</p>
      {next && <p>Next: <b>{next.name ?? next.words}</b>{line.until && (next.late ? `, ${next.when}` : `, about ${hour(line.until)}`)}</p>}
      <div className="ways">
        {reelHere(film, index).clips.length > 0 && <button className="deed" onClick={play}><Icon name="play" size={16} />Play the film so far</button>}
        <Link className="button" to="/">See what is being made</Link>
      </div>
    </div>
  );
}
