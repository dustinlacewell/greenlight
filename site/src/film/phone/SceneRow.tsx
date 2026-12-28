/** A scene of the list: its picture from edge to edge where something is made of it, else a thin dark band. */
import { useEffect, useRef, useState } from 'react';
import { listLength, madeSeconds } from '../../../shared/length.ts';
import type { Media, Scene, State } from '../../../shared/types.ts';
import { thumbUrl } from '../../api.ts';
import { Icon } from '../../deck/icons.tsx';
import type { Standing } from '../../desk/standing.ts';
import { HeartOver } from '../../heart/Heart.tsx';
import { OpenLink } from '../../things/OpenLink.tsx';
import { fileThing } from '../../things/thing.ts';
import type { Steering } from '../../steering.ts';
import { NextUpButton } from '../../shot/NextUpButton.tsx';
import { ShotForm } from '../../shot/ShotForm.tsx';
import { length } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { StandingWord } from '../../ui/Mark.tsx';
import { stateWords } from '../../ui/words.ts';

const Fresh = () => <i className="reel-fresh" aria-label="new" />;

/** That it has a film, its picture says: the word stands for what waits, what is made now, and their mark. */
const told = (is: Standing) => is.kind === 'waits' || is.kind === 'making' || is.kind === 'mark';

export function Made({ scene, picture, fresh, stands }: { scene: Scene; picture?: Media; fresh: boolean; stands: Standing }) {
  // A round play mark on the still plays it; the rest of the row opens the scene.
  const shot = picture?.kind === 'video' ? scene.shots.find((s) => s.media.some((m) => m.path === picture.path)) : undefined;
  const made = madeSeconds([scene]);
  return (
    <div className="reel-row" data-row="">
    <Link to={`/scene/${encodeURIComponent(scene.id)}`} className="reel-made">
      {picture && <img src={thumbUrl(picture.path, picture.mtime, 780)} alt="" loading="lazy" decoding="async" />}
      <span className="on-it">
        <b>{scene.name}{fresh && <Fresh />}</b>
        <span>{told(stands) && <StandingWord of={stands} />}{made ? `${length(made)} of ${length(scene.seconds)}` : `${length(scene.seconds)} to make`}</span>
      </span>
      <span className="meter"><i style={{ width: `${Math.min(1, made / scene.seconds) * 100}%` }} /></span>
    </Link>
    {shot && (
      <OpenLink thing={fileThing(picture!.path)} className="play-one" aria-label={`Play ${shot.name}`}>
        <Icon name="play" size={22} />
      </OpenLink>
    )}
    {picture && <HeartOver file={picture.path} />}
    </div>
  );
}

interface EmptyProps { scene: Scene; fresh: boolean; open: boolean; onTap: () => void; film: State; steering: Steering }

export function Empty({ scene, fresh, open, onTap, film, steering }: EmptyProps) {
  const [adding, setAdding] = useState(false);
  const shots = scene.shots.filter((s) => s.state !== 'dropped');
  const band = useRef<HTMLElement>(null);
  // Opened or grown at the foot of the list, it is brought up into sight, once it has its height.
  const tapped = useRef(false);
  useEffect(() => {
    if (!open || !tapped.current) return;
    const t = setTimeout(() => band.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }), 220);
    return () => clearTimeout(t);
  }, [open, adding]);
  return (
    <section ref={band} className={`reel-band${open ? ' open' : ''}`} data-row="">
      <button className="reel-band-head" onClick={() => { tapped.current = true; onTap(); }} aria-expanded={open}>
        <b>{scene.name}{fresh && <Fresh />}</b>
        <span>{length(scene.seconds)}</span>
      </button>
      <div className="drawer" inert={!open}>
        <div>
          {scene.knows && <p className="reel-knows">{scene.knows}</p>}
          {shots.map((s) => (
            <Link key={s.id} to={`/shot/${encodeURIComponent(s.id)}`} className="reel-planned">
              <b>{s.name}</b>
              <span>{[stateWords(s.state), listLength(s)].filter(Boolean).join(' · ')}</span>
            </Link>
          ))}
          {adding ? (
            <ShotForm title={`A new shot in ${scene.name}`} start={{ name: '', seconds: Math.min(60, scene.seconds), line: '' }} action="Add the shot"
              onCancel={() => setAdding(false)}
              onSave={async (v) => { if (await steering.apply({ op: 'add', scene: scene.id, ...v }, 'Added. It is planned.')) setAdding(false); }} />
          ) : (
            <div className="reel-acts">
              {film.editable && <button className="add" onClick={() => setAdding(true)}><em>+</em> Add a shot</button>}
              <NextUpButton id={scene.id} film={film} steering={steering} />
              <Link to={`/scene/${encodeURIComponent(scene.id)}`} className="more">The scene's page</Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
