/** One shot: the way there in the head, and its named parts one below another (shot-parts.tsx). */
import { useState } from 'react';
import { headLength } from '../../../shared/length.ts';
import type { Shot } from '../../../shared/types.ts';
import type { Mark, ViewProps } from '../../film/FilmView.tsx';
import { ChangeShot } from '../../shot/ChangeShot.tsx';
import { MoveScene } from '../../shot/MoveScene.tsx';
import { NextUpButton } from '../../shot/NextUpButton.tsx';
import { useShotView } from '../../shot/useShotView.ts';
import { GREEN_WORDS } from '../../ui/green.ts';
import { Link } from '../../ui/Link.tsx';
import { StandingWord } from '../../ui/Mark.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { useQueue } from '../judge/JudgePage.tsx';
import { ShotTabs } from '../made/ShotTabs.tsx';
import { makingOf, shotStanding, waitsOf } from '../standing.ts';
import { Crumbs } from './Crumbs.tsx';
import { SHOT_PARTS, type ShotContext } from './shot-parts.tsx';

type Props = ViewProps & { shot: Shot; mark?: Mark; onMark: (m?: Mark) => void };

export function ShotDesk(props: Props) {
  const { film, index, route, steering, shot, onMark } = props;
  const view = useShotView(film, index, route, shot, onMark);
  const [changing, setChanging] = useState(false);
  const queue = useQueue(film, index);
  // Where this very file waits in the row, the mark given here takes it out of the row.
  const card = view.media && queue.find((c) => 'file' in c && c.file === view.media!.path)?.key;
  const context: ShotContext = { ...props, ...view, card };
  const { scene, offer } = view;
  const long = headLength(shot, view.media);
  return (
    <Panel main icon="film" className="stand" count={<ShotTabs id={shot.id} />} help="One shot: watch it, say what it is, look at older versions."
      name={<Crumbs steps={[{ to: '/film', name: 'The film' }, { to: `/scene/${encodeURIComponent(scene.id)}`, name: scene.name }, { to: `/shot/${encodeURIComponent(shot.id)}`, name: shot.name }]} />}
      actions={<>
        {offer && <Link className="button deed-wait" to={`/choose/${encodeURIComponent(shot.id)}`} title="Options that wait for your word">Pick among {offer.options.length}</Link>}
        <NextUpButton id={shot.id} film={film} steering={steering} />
        {film.editable && <button aria-pressed={changing} className={changing ? 'on' : ''} title="Name, length, line and place of this shot" onClick={() => setChanging(!changing)}>Change it</button>}
      </>}>
      <div className="page shot-page">
        <p className="shot-line">
          {long && <b>{long}</b>}<StandingWord of={shotStanding(shot, { waits: waitsOf(queue), making: makingOf(film) })} />
          {shot.line && <span title={shot.line}>{shot.line}</span>}
          {shot.green && <em>You said: {GREEN_WORDS[shot.green]}</em>}
        </p>
        {shot.state !== 'dropped' && (changing || shot.moved) && <MoveScene film={film} index={index} shot={shot} steering={steering} />}
        {changing && <ChangeShot shot={shot} scene={scene} steering={steering} onDone={() => setChanging(false)} />}
        {SHOT_PARTS.filter((p) => p.there(context)).map((p) => (
          <Panel key={p.id} part name={p.name} icon={p.icon} help={p.help} count={p.count?.(context)} actions={p.actions?.(context)} className={`part-${p.id}`}>
            <p.Body {...context} />
          </Panel>
        ))}
      </div>
    </Panel>
  );
}
