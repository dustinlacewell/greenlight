import { useEffect, useRef } from 'react';
import { listLength, madeSeconds } from '../../shared/length.ts';
import type { Shot, State } from '../../shared/types.ts';
import { sceneStanding, shotStanding, type Marked, type Standing } from '../desk/standing.ts';
import { StandingWord } from '../ui/Mark.tsx';
import { frontOf } from './front.ts';
import { sceneState, type Index } from '../film-index.ts';
import type { Seenness } from '../seen.ts';
import { length } from '../ui/format.ts';
import { stateWords } from '../ui/words.ts';
import { Link } from '../ui/Link.tsx';
import { Thumb } from '../ui/Thumb.tsx';

/** `marked`: given at the desk, where a state is said as it stands to them. */
interface Props { film: State; index: Index; chosen: string; seen: Seenness; marked?: Marked }

export function Tree({ film, index, chosen, seen, marked }: Props) {
  const list = useRef<HTMLElement>(null);
  useEffect(() => { list.current?.querySelector('.row.chosen')?.scrollIntoView({ block: 'nearest' }); }, [chosen]);
  const row = (id: string, depth: number, name: string, long: string, state: string, shot?: Shot, stands?: Standing) => (
    <Link key={id} to={index.href(id)} data-id={id} title={name}
      className={`row d${depth} s-${state.replace(' ', '-')}${chosen === id ? ' chosen' : ''}${seen.isNew(id) ? ' fresh' : ''}`}>
      {shot && <Thumb media={frontOf(film, shot)} width={160} />}
      <span className="name">{name}</span>
      <span className="len">{long}</span>
      <span className="state">{marked ? stands && <StandingWord of={stands} /> : stateWords(state)}</span>
    </Link>
  );
  return (
    <nav className="region tree" ref={list}>
      <p className="tree-sum"><b>{length(film.seconds - madeSeconds(index.scenes))}</b> of {length(film.seconds)} still to make</p>
      <Link to="/film" className={`row d0 whole${chosen === 'film' ? ' chosen' : ''}`}>
        <span className="name">The whole film</span><span className="len">{length(film.seconds)}</span><span className="state" />
      </Link>
      {film.sections.map((section) => (
        <div key={section.id}>
          {row(section.id, 0, section.name, length(section.scenes.reduce((n, c) => n + c.seconds, 0)), '')}
          {section.scenes.map((scene) => (
            <div key={scene.id}>
              {row(scene.id, 1, scene.name, length(scene.seconds), sceneState(scene, film.inHand), undefined, marked && sceneStanding(scene, marked))}
              {scene.shots.map((s) => row(s.id, 2, s.name, listLength(s, frontOf(film, s)), s.state, s, marked && shotStanding(s, marked)))}
              {film.editable && <Link className="row d2 add" to={`/scene/${encodeURIComponent(scene.id)}?add=1`}>Add a shot</Link>}
            </div>
          ))}
        </div>
      ))}
    </nav>
  );
}
