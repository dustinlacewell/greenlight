/** The film, or one section of it: every scene in order with its newest picture and how much of it is filled. */
import { madeSeconds } from '../../shared/length.ts';
import type { Scene, Section } from '../../shared/types.ts';
import { sceneState } from '../film-index.ts';
import { HeartOn } from '../heart/Heart.tsx';
import { PlayButton } from '../play/PlayButton.tsx';
import { length } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import type { ViewProps } from './FilmView.tsx';
import { sceneFront } from './front.ts';
import { news } from './news.ts';
import { sceneStanding, type Marked } from '../desk/standing.ts';
import { StandingWord } from '../ui/Mark.tsx';

export function FilmRows({ film, index, seen, section, bare, marked }: ViewProps & { section?: Section; bare?: boolean; marked?: Marked }) {
  const sections = section ? [section] : film.sections;
  const phone = usePhone();
  const scenes = sections.flatMap((s) => s.scenes);
  const have = madeSeconds(scenes);
  const all = scenes.reduce((n, c) => n + c.seconds, 0);
  const row = (scene: Scene) => {
    const made = madeSeconds([scene]);
    const state = sceneState(scene, film.inHand);
    const line = seen.isNew(scene.id) ? news(index.talk(scene.id)) : '';
    const front = sceneFront(film, scene);
    const shelf = front ? undefined : scene.shelf.find((m) => m.kind !== 'audio' && m.size > 1000);
    return (
      <HeartOn key={scene.id} className="on-row" file={(front ?? shelf)?.path}>
      <Link to={`/scene/${encodeURIComponent(scene.id)}`} className={`scene-row s-${state.replace(' ', '-')}${seen.isNew(scene.id) ? ' fresh' : ''}`}>
        <span className={`face${front ? '' : shelf ? ' from-shelf' : ' nothing'}`}>
          <Thumb media={front ?? shelf} width={state === 'in hand' && !phone ? 1280 : undefined} />
          {shelf && <em>an old picture</em>}
        </span>
        <span className="what">
          <b>{scene.name}</b>
          <span>{scene.knows}</span>
          {line && <span className="news">{line}</span>}
        </span>
        <span className="fill">
          <span className="bar"><i style={{ width: `${scene.seconds ? Math.min(1, made / scene.seconds) * 100 : 0}%` }} /></span>
          <span>{made ? `${length(made)} of ${length(scene.seconds)}` : `${length(scene.seconds)} to make`}</span>
        </span>
        <span className="state">{marked ? <StandingWord of={sceneStanding(scene, marked)} /> : state}</span>
      </Link>
      </HeartOn>
    );
  };
  return (
    <div className="page">
      <header className="head">
        {!bare && <h1>{section ? section.name : 'The film'}</h1>}
        <p className="sum"><b>{length(all - have)}</b> of {length(all)} still to make.</p>
        {!section && <PlayButton film={film} index={index} />}
      </header>
      {sections.map((s) => (
        <section key={s.id}>
          {!section && <h2><Link to={`/section/${encodeURIComponent(s.id)}`}>{s.name}</Link></h2>}
          {s.scenes.map(row)}
        </section>
      ))}
    </div>
  );
}
