import { listLength } from '../../shared/length.ts';
import type { Scene, Shot as ShotData } from '../../shared/types.ts';
import { filled, sceneState } from '../film-index.ts';
import { HeartOn } from '../heart/Heart.tsx';
import { go } from '../route.ts';
import { hours, length } from '../ui/format.ts';
import { stateWords } from '../ui/words.ts';
import { AnyFile } from '../things/AnyFile.tsx';
import { OpenLink } from '../things/OpenLink.tsx';
import { Shot } from '../things/Shot.tsx';
import { Folded } from '../ui/Folded.tsx';
import { Link } from '../ui/Link.tsx';
import { Markdown } from '../ui/Markdown.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { Brought, BroughtRows } from '../refs/Brought.tsx';
import { Panel } from '../ui/Panel.tsx';
import { ShotForm } from '../shot/ShotForm.tsx';
import { NextUpButton } from '../shot/NextUpButton.tsx';
import type { ViewProps } from './FilmView.tsx';
import { frontOf } from './front.ts';
import { shotStanding, type Marked } from '../desk/standing.ts';
import { StandingWord } from '../ui/Mark.tsx';

export function ScenePage({ film, index, scene, route, seen, steering, bare, marked }: ViewProps & { scene: Scene; bare?: boolean; marked?: Marked }) {
  const adding = film.editable && route.query.has('add');
  const hole = scene.seconds - filled(scene);
  const shots = scene.shots.filter((s) => s.state !== 'dropped');
  const long = (s: ShotData) => { const l = listLength(s, frontOf(film, s)); return l && `${l} · `; };
  const gone = scene.shots.filter((s) => s.state === 'dropped');
  return (
    <div className="page">
      {!bare && <header className="head">
        <h1>{scene.name}</h1>
        <p className="meta"><span>{length(scene.seconds)}</span><span>{stateWords(sceneState(scene, film.inHand))}</span></p>
        <div className="acts"><NextUpButton id={scene.id} film={film} steering={steering} /></div>
      </header>}
      {scene.knows && <p className="knows">{film.editable && <small>After it, the viewer knows</small>}{scene.knows}</p>}
      {adding && (
        <ShotForm title={`A new shot in ${scene.name}`} start={{ name: '', seconds: Math.min(60, hole || 60), line: '' }} action="Add the shot"
          onCancel={() => go(`/scene/${encodeURIComponent(scene.id)}`, true)}
          onSave={async (v) => {
            const id = await steering.apply({ op: 'add', scene: scene.id, ...v }, 'Added. It is planned.');
            if (id) go(`/shot/${encodeURIComponent(id)}`);
          }} />
      )}
      <div className="cards">
        {shots.map((s) => (
          <HeartOn key={s.id} className="on-card" file={frontOf(film, s)?.path}>
          <OpenLink thing={{ kind: 'shot', of: s.id }} className={`card s-${s.state}${seen.isNew(s.id) ? ' fresh' : ''}`}>
            <Thumb media={frontOf(film, s)} width={1280} />
            <span className="title"><b>{s.name}</b><span>{long(s)}{marked ? <StandingWord of={shotStanding(s, marked)} /> : stateWords(s.state)}</span></span>
            <span className="line">{s.line}</span>
          </OpenLink>
          </HeartOn>
        ))}
        {film.editable && hole > 0 && (
          <Link to={`/scene/${encodeURIComponent(scene.id)}?add=1`} className="card hole-card">
            <span className="thumb"><em>{length(hole)} has no shot</em></span>
            <span className="title"><b>Add a shot</b></span>
          </Link>
        )}
      </div>
      {gone.length > 0 && <p className="dropped-list">Dropped: {gone.map((s) => <Shot key={s.id} id={s.id} as="line" />)}</p>}
      {bare ? (
        <Panel part name="What you brought" icon="made" help="Pictures and links you brought for this scene." className="brought-here">
          <BroughtRows film={film} index={index} thing={scene.id} steering={steering} to={`/words/showed?to=${scene.id}`} />
        </Panel>
      ) : <Brought film={film} index={index} thing={scene.id} steering={steering} />}
      {scene.brief && (
        <Folded title="The plan the crew wrote"><Markdown text={hours(scene.brief.text)} /></Folded>
      )}
      {scene.shelf.length > 0 && (
        <Folded title="Old pictures">
          <ul className="thing-tiles">{scene.shelf.map((m) => <li key={m.path}><AnyFile file={m.path} as="still" /></li>)}</ul>
        </Folded>
      )}
    </div>
  );
}
