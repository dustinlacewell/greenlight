/** The film: the 40 minutes across the top, the list of scenes and shots, what is chosen, and the talk about it. */
import { madeSeconds } from '../../../shared/length.ts';
import { useEffect, useState } from 'react';
import { FilmRows } from '../../film/FilmRows.tsx';
import type { Mark, ViewProps } from '../../film/FilmView.tsx';
import { NotThere } from '../../film/NotThere.tsx';
import { ScenePage } from '../../film/ScenePage.tsx';
import { Talk } from '../../film/Talk.tsx';
import { Tree } from '../../film/Tree.tsx';
import { Compare } from '../../shot/Compare.tsx';
import { NextUpButton } from '../../shot/NextUpButton.tsx';
import { Timeline } from '../../timeline/Timeline.tsx';
import { FilmEditor } from '../../editor/FilmEditor.tsx';
import { go, type Route } from '../../route.ts';
import { seekOn } from '../../shot/on-screen.ts';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { length } from '../../ui/format.ts';
import { Panel } from '../../ui/Panel.tsx';
import { useQueue } from '../judge/JudgePage.tsx';
import { MadeDesk } from '../made/MadeDesk.tsx';
import { PlayMade } from '../play/PlayMade.tsx';
import { StrangerPage } from '../stranger/StrangerPage.tsx';
import { makingOf, waitsOf, type Marked } from '../standing.ts';
import { Crumbs, type Step } from './Crumbs.tsx';
import { ShotDesk } from './ShotDesk.tsx';

const TOP: Step = { to: '/film', name: 'The film' };

function Main(props: ViewProps & { mark?: Mark; setMark: (m?: Mark) => void; marked: Marked }) {
  const { film, index, route, steering, mark, setMark, marked } = props;
  const shot = index.shot(route.id);
  const scene = index.scene(route.id);
  if (route.view === 'shot' && shot) return <ShotDesk key={route.id} {...props} shot={shot} mark={mark} onMark={setMark} />;
  const panel = (steps: Step[], help: string, children: React.ReactNode, actions?: React.ReactNode) => (
    <Panel main icon="film" className="stand" name={<Crumbs steps={steps} />} help={help} actions={actions}>{children}</Panel>
  );
  if (route.view === 'compare' && shot) {
    return panel([TOP, { to: `/shot/${encodeURIComponent(shot.id)}`, name: shot.name }, { to: `/shot/${encodeURIComponent(shot.id)}/compare`, name: 'Side by side' }],
      'Versions side by side. Choose one.', <Compare {...props} shot={shot} />);
  }
  if (route.view === 'scene' && scene) {
    return panel([TOP, { to: `/scene/${encodeURIComponent(scene.id)}`, name: scene.name }], 'One scene: its shots. Open one, or add one.',
      <ScenePage key={route.id} {...props} scene={scene} marked={marked} bare />, <NextUpButton id={scene.id} film={film} steering={steering} />);
  }
  const section = route.view === 'section' ? index.section(route.id) : undefined;
  if (route.view !== 'film' && !section) return panel([TOP], 'Nothing is at this address.', <NotThere scene={route.view === 'scene'} />);
  return panel(section ? [TOP, { to: `/section/${encodeURIComponent(section.id)}`, name: section.name }] : [TOP],
    'Every scene in the order of the film. Play what there is, or open a scene.', <FilmRows {...props} section={section} marked={marked} bare />);
}

/** A shot has a page of its own; every other address of the film opens the film itself. */
export const ofAShot = ({ view }: Pick<Route, 'view'>): boolean => view === 'shot' || view === 'compare';

export const FilmPage = (props: ViewProps) =>
  (ofAShot(props.route) ? <ShotPlace {...props} /> : <FilmEditor film={props.film} scene={props.route.view === 'scene' ? props.route.id : undefined} />);

function ShotPlace(props: ViewProps) {
  const { film, index, route, seen, steering } = props;
  const [mark, setMark] = useState<Mark>();
  const about = route.id || 'film';
  useEffect(() => {
    setMark(undefined);
    document.querySelector('.page-film .stand .panel-body')?.scrollTo(0, 0);
  }, [about, route.view]);
  const marked = { waits: waitsOf(useQueue(film, index)), making: makingOf(film) };
  const empty = film.seconds - madeSeconds(index.scenes);
  const name = index.nameOf(about);
  const made = route.view === 'shot' && route.query.has('made') ? index.shot(route.id) : undefined;
  const played = route.view === 'shot' && route.query.has('play') ? index.shot(route.id) : undefined;
  if (played) return <PlayMade key={played.id} shot={played} film={film} />;
  const watched = route.view === 'shot' && route.query.has('stranger') ? index.shot(route.id) : undefined;
  if (watched) return <StrangerPage key={watched.id} shot={watched} asked={route.query.get('stranger')} />;
  if (made) return <MadeDesk key={made.id} shot={made} film={film} />;
  /** A film of this shot comes to its own place at the left; any other opens over the page. */
  const bring = (file: string, second?: number) => {
    const own = index.shot(about)?.media.some((m) => m.path === file);
    if (!own) return open(fileThing(file, { at: second }));
    if (second !== undefined && seekOn(file, second)) return;
    go(`/shot/${encodeURIComponent(about)}?v=${encodeURIComponent(file)}${second === undefined ? '' : `&t=${second}`}`, true);
  };
  return (
    <div className="page-film">
      <Panel name={`The ${Math.round(film.seconds / 60)} minutes`} icon="strip" className="whole-time" count={`${length(empty)} still to make`}
        help="The whole film, true to length. Click a scene or a shot. Drag a shot to move it in its time."
        actions={<ul className="strip-key" aria-label="What the strip shows">
          <li><i className="k-film" />a film</li><li><i className="k-plan" />planned</li><li><i className="k-empty" />nothing yet</li><li><i className="k-waits" />waits for you</li>
        </ul>}>
        <Timeline film={film} index={index} chosen={about} seen={seen} steering={steering} waits={marked.waits} />
      </Panel>
      <Panel name="Scenes and shots" icon="tree" className="list" help="Every scene and shot of the film. Click one to open it.">
        <div className="tree-heads" aria-hidden="true"><span>Name</span><span>Length</span><span>State</span></div>
        <Tree film={film} index={index} chosen={about} seen={seen} marked={marked} />
      </Panel>
      <Main {...props} mark={mark} setMark={setMark} marked={marked} />
      <Panel name={`Talk about: ${name}`} icon="words" className="talking" help={`What was said about ${name}, newest first. Write at the foot.`}>
        <Talk key={about} film={film} index={index} thing={about} mark={mark} clearMark={() => setMark(undefined)} since={seen.sinceOpen} steering={steering}
          landed={route.query.get('said') ?? undefined} onFile={bring} />
      </Panel>
    </div>
  );
}
