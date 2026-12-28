/** Tree, what is chosen, and the talk about it. The mark on a picture is shared by the player and the note box. */
import { useEffect, useState } from 'react';
import type { State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import type { Route } from '../route.ts';
import type { Seenness } from '../seen.ts';
import type { Steering } from '../steering.ts';
import { Compare } from '../shot/Compare.tsx';
import { ShotPage } from '../shot/ShotPage.tsx';
import { FilmRows } from './FilmRows.tsx';
import { NotThere } from './NotThere.tsx';
import { ScenePage } from './ScenePage.tsx';
import { Talk } from './Talk.tsx';
import { Tree } from './Tree.tsx';

/** `typed`: the second as the patron typed it, for a film whose clock the page can't read. */
export interface Mark { file: string; second?: number; x?: number; y?: number; typed?: string }
export interface ViewProps { film: State; index: Index; route: Route; seen: Seenness; steering: Steering }

export function FilmView(props: ViewProps) {
  const { film, index, route, seen } = props;
  const [mark, setMark] = useState<Mark>();
  const about = route.id || 'film';
  useEffect(() => {
    setMark(undefined);
    document.querySelector('.middle')?.scrollTo(0, 0);
  }, [about, route.view]);
  const middle = route.view === 'compare' && index.shot(route.id) ? <Compare {...props} shot={index.shot(route.id)!} />
      : route.view === 'shot' && index.shot(route.id) ? <ShotPage key={route.id} {...props} shot={index.shot(route.id)!} mark={mark} onMark={setMark} />
        : route.view === 'scene' && index.scene(route.id) ? <ScenePage key={route.id} {...props} scene={index.scene(route.id)!} />
          : ['shot', 'compare', 'scene'].includes(route.view) || (route.view === 'section' && !index.section(route.id)) ? <NotThere scene={route.view === 'scene'} />
          : <FilmRows {...props} section={route.view === 'section' ? index.section(route.id) : undefined} />;
  return (
    <main className={`columns film-view${route.view === 'film' || route.view === 'section' ? ' listing' : ''}`}>
      <Tree film={film} index={index} chosen={about} seen={seen} />
      <div className="region middle">{middle}</div>
      <Talk key={about} film={film} index={index} thing={about} mark={mark} clearMark={() => setMark(undefined)} since={seen.sinceOpen}
        steering={props.steering} />
    </main>
  );
}
