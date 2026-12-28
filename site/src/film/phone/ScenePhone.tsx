/** A scene on a phone: what the viewer knows after it, its shots as large pictures in order, and "Add a shot". */
import { useState } from 'react';
import { listLength } from '../../../shared/length.ts';
import type { Scene, Shot as ShotData, State } from '../../../shared/types.ts';
import { thumbUrl } from '../../api.ts';
import { frameUrl } from '../../deck/Moments.tsx';
import { filled, type Index } from '../../film-index.ts';
import { HeartOn } from '../../heart/Heart.tsx';
import { PlaceTalk } from '../../history/around/PlaceTalk.tsx';
import { Brought } from '../../refs/Brought.tsx';
import type { Route } from '../../route.ts';
import type { Seenness } from '../../seen.ts';
import { PhoneHead } from '../../shell/PhoneHead.tsx';
import { NextUpButton } from '../../shot/NextUpButton.tsx';
import type { Steering } from '../../steering.ts';
import { AnyFile } from '../../things/AnyFile.tsx';
import { OpenLink } from '../../things/OpenLink.tsx';
import { Shot } from '../../things/Shot.tsx';
import { Folded } from '../../ui/Folded.tsx';
import { hours, length } from '../../ui/format.ts';
import { Markdown } from '../../ui/Markdown.tsx';
import { stateWords } from '../../ui/words.ts';
import { frontOf } from '../front.ts';
import { AddShot } from './AddShot.tsx';

function Large({ film, shot, fresh }: { film: State; shot: ShotData; fresh: boolean }) {
  const m = frontOf(film, shot);
  const verdict = m?.grade;
  return (
    <HeartOn file={m?.path}>
    <OpenLink thing={{ kind: 'shot', of: shot.id }} className={m ? 'large' : 'large bare'}>
      {m ? <img src={m.kind === 'video' ? frameUrl(m, 1) : thumbUrl(m.path, m.mtime, 780)} alt="" loading="lazy" decoding="async"
        onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : null}
      {verdict && <em className={`v-${verdict}`}>{verdict[0].toUpperCase() + verdict.slice(1)}</em>}
      <span className="on-it">
        <b>{shot.name}{fresh && <i aria-label="new" />}</b>
        <span>{[listLength(shot, m), stateWords(shot.state)].filter(Boolean).join(' · ')}</span>
      </span>
    </OpenLink>
    </HeartOn>
  );
}

interface Props { film: State; index: Index; route: Route; scene: Scene; seen: Seenness; steering: Steering; lost: boolean }

export function ScenePhone({ film, index, route, scene, seen, steering, lost }: Props) {
  const [adding, setAdding] = useState(film.editable && route.query.has('add'));
  const shots = scene.shots.filter((s) => s.state !== 'dropped');
  const gone = scene.shots.filter((s) => s.state === 'dropped');
  const empty = scene.seconds - filled(scene);
  return (
    <div className="page-phone scene-phone">
      <PhoneHead film={film} route={route} lost={lost} />
      <main>
        {scene.knows && <p className="shot-line">{scene.knows}</p>}
        {shots.map((s) => <Large key={s.id} film={film} shot={s} fresh={seen.isNew(s.id)} />)}
        {shots.length === 0 && <p className="shot-line">No shot yet.</p>}
        <div className="acts">
          {film.editable && <button className="add" onClick={() => setAdding(true)}><em>+</em> Add a shot{empty > 0 && <small>{length(empty)} has no shot</small>}</button>}
          <NextUpButton id={scene.id} film={film} steering={steering} />
          {gone.length > 0 && <p className="quiet">Dropped: {gone.map((s) => <Shot key={s.id} id={s.id} as="line" />)}</p>}
        </div>
        <h2 className="tk-title">The talk</h2>
        <PlaceTalk id={scene.id} />
        <Brought film={film} index={index} thing={scene.id} steering={steering} />
        {scene.brief && <Folded title="The plan the crew wrote"><Markdown text={hours(scene.brief.text)} /></Folded>}
        {scene.shelf.length > 0 && (
          <Folded title="Old pictures">
            <ul className="thing-tiles">{scene.shelf.map((m) => <li key={m.path}><AnyFile file={m.path} as="still" /></li>)}</ul>
          </Folded>
        )}
      </main>
      {adding && <AddShot scene={scene} taken={index.shots.map((s) => s.name)} empty={empty} steering={steering} onClose={() => setAdding(false)} />}
      {steering.said && <div className="toast" role="status" onClick={steering.hush}>{steering.said}</div>}
    </div>
  );
}
