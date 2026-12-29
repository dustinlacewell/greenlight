/** The film on a phone: what is made, the whole film as a bar, and its scenes from the first to the last. */
import { production } from '../../production.ts';
import { useLayoutEffect, useRef, useState } from 'react';
import type { State } from '../../../shared/types.ts';
import { Bell } from '../../bell/Bell.tsx';
import { Tabs } from '../../deck/Tabs.tsx';
import type { Index } from '../../film-index.ts';
import type { Seenness } from '../../seen.ts';
import type { Steering } from '../../steering.ts';
import { useQueue } from '../../desk/judge/JudgePage.tsx';
import { makingOf, sceneStanding, waitsOf } from '../../desk/standing.ts';
import { PlayButton } from '../../play/PlayButton.tsx';
import { length } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { sceneFront } from '../front.ts';
import { FilmBar } from './FilmBar.tsx';
import { Empty, Made } from './SceneRow.tsx';
import { begun } from './scale.ts';

/** Where they were, kept while they look at a scene and come back. */
const kept = { scroll: 0, open: new Set<string>() };

interface Props { film: State; index: Index; seen: Seenness; steering: Steering; lost: boolean }

export function FilmPhone({ film, index, seen, steering, lost }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(kept.open);
  const marked = { waits: waitsOf(useQueue(film, index)), making: makingOf(film) };
  const all = index.scenes.reduce((n, c) => n + c.seconds, 0);
  useLayoutEffect(() => { list.current!.scrollTop = kept.scroll; }, []);
  const tap = (id: string) => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    kept.open = next;
    setOpen(next);
  };
  return (
    <div className="app film-phone">
      <main className="reel">
        <header className="reel-head">
          <div>
            <h1>{film.title || production.name}</h1>
            <p>{lost ? 'No connection.' : `${length(all)} planned`}</p>
          </div>
          <Bell />
          <Link to="/words/showed?to=film" className="ref-button"><em>+</em> Show us</Link>
        </header>
        <PlayButton film={film} index={index} />
        <FilmBar film={film} scenes={index.scenes} list={list} />
        <div className="reel-list" ref={list} onScroll={(e) => { kept.scroll = e.currentTarget.scrollTop; }}>
          {index.scenes.map((scene) => (begun(scene)
            ? <Made key={scene.id} scene={scene} picture={sceneFront(film, scene)} fresh={seen.isNew(scene.id)} stands={sceneStanding(scene, marked)} />
            : <Empty key={scene.id} scene={scene} fresh={seen.isNew(scene.id)} open={open.has(scene.id)} onTap={() => tap(scene.id)}
                film={film} steering={steering} />))}
        </div>
      </main>
      <Tabs on="film" />
      {steering.said && <div className="toast" role="status" onClick={steering.hush}>{steering.said}</div>}
    </div>
  );
}
