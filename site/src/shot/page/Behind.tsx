/** At the foot of the shelf, only where there is something: what the owner brought for the shot, and the crew's own pages about it. */
import type { Shot, State } from '../../../shared/types.ts';
import type { Index } from '../../film-index.ts';
import { RefList } from '../../refs/RefList.tsx';
import type { Steering } from '../../steering.ts';
import { Folded } from '../../ui/Folded.tsx';
import { hours } from '../../ui/format.ts';
import { Markdown } from '../../ui/Markdown.tsx';

export function Behind({ film, index, shot, steering }: { film: State; index: Index; shot: Shot; steering: Steering }) {
  const brought = film.references.filter((r) => r.thing === shot.id);
  return (
    <>
      {brought.length > 0 && <div className="sp-behind"><h2>What you brought</h2><RefList references={brought} index={index} here={shot.id} steering={steering} /></div>}
      {shot.pages.length > 0 && <div className="sp-behind"><h2>What the crew wrote</h2>{shot.pages.map((p) => <Folded key={p.path} title={p.title} peek={p.text}><Markdown text={hours(p.text)} /></Folded>)}</div>}
    </>
  );
}
