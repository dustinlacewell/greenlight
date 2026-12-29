/** Two to four versions side by side. Choose one: it becomes the shot's pick. */
import { useState } from 'react';
import type { Shot } from '../../shared/types.ts';
import { fileUrl, thumbUrl } from '../api.ts';
import type { ViewProps } from '../film/view.ts';
import { Heart } from '../heart/Heart.tsx';
import { base, length } from '../ui/format.ts';
import { titleOf } from '../ui/title.ts';
import { Link } from '../ui/Link.tsx';
import { AwayFilm } from './AwayFilm.tsx';
import { useShowing } from './away.ts';
import { playsHere } from './showing.ts';
import { fromVideo } from './playback.ts';
import { useSync } from './sync.ts';
import { FolderRound } from '../things/ToFolder.tsx';

export function Compare({ film, index, route, steering, shot }: ViewProps & { shot: Shot }) {
  const paths = route.query.getAll('v').slice(0, 4);
  const media = paths.flatMap((p) => shot.media.find((m) => m.path === p) ?? []);
  const screen = useShowing();
  const films = media.filter((m) => m.kind === 'video' && playsHere(screen(m)));
  const [heard, setHeard] = useState('');
  const sync = useSync(heard);
  return (
    <div className="page compare">
      <header className="head">
        <h1>{shot.name}: side by side</h1>
        <div className="acts"><Link className="button" to={`/shot/${encodeURIComponent(shot.id)}`}>Back to the shot</Link></div>
      </header>
      <div className={`wall n${media.length}`}>
        {media.map((m, i) => {
          const on = screen(m);
          return (
          <figure key={m.path} className={shot.pick === m.path ? 'picked' : ''}>
            {on.how !== 'file'
              ? <AwayFilm media={m} screen={on} onPlayback={sync.hold(m.path)} onChange={sync.measured} />
              : m.kind === 'video'
                ? <video ref={(v) => sync.hold(m.path)(v ? fromVideo(v) : undefined)} src={fileUrl(m.path)} playsInline preload="auto"
                  muted={heard !== m.path} poster={thumbUrl(m.path, m.mtime, 1280)} onLoadedMetadata={sync.measured} />
                : <img src={fileUrl(m.path)} alt={m.path} />}
            <figcaption>
              <b>{'ABCD'[i]}</b><span title={m.path}>{titleOf(m.path, index)}</span>
              {films.includes(m) && (
                <button aria-pressed={heard === m.path} className={heard === m.path ? 'on' : ''} onClick={() => setHeard(heard === m.path ? '' : m.path)}>
                  Sound
                </button>
              )}
              {film.editable && <button className={shot.pick === m.path ? 'on' : 'primary'}
                onClick={() => void steering.apply({ op: 'pick', id: shot.id, path: shot.pick === m.path ? null : m.path },
                  shot.pick === m.path ? 'The pick is taken back.' : `${'ABCD'[i]} is the pick.`)}>
                {shot.pick === m.path ? '✓ The pick' : 'Choose this'}
              </button>}
              <Heart file={m.path} /><FolderRound file={m.path} />
            </figcaption>
          </figure>
          );
        })}
      </div>
      {films.length > 0 && (
        <div className="transport">
          <button className="primary" onClick={sync.toggle}>{sync.playing ? 'Pause' : 'Play all'}</button>
          <input type="range" min={0} max={sync.total || 0} step={0.04} value={sync.time} onChange={(e) => sync.seek(+e.target.value)} aria-label="Time" />
          <span>{length(sync.time)} / {length(sync.total)}</span>
        </div>
      )}
      {media.length < 2 && <p className="nothing-yet">Choose two to four versions on the shot's page.</p>}
    </div>
  );
}
