/** At the foot of the shelf, only where there is something: what the owner brought for it, and the crew's own pages about it. */
import type { State } from '../../../shared/types.ts';
import type { Index, Versioned } from '../../film-index.ts';
import { RefList } from '../../refs/RefList.tsx';
import type { Steering } from '../../steering.ts';
import { Folded } from '../../ui/Folded.tsx';
import { hours } from '../../ui/format.ts';
import { Markdown } from '../../ui/Markdown.tsx';

export function Behind({ film, index, made, steering }: { film: State; index: Index; made: Versioned; steering: Steering }) {
  const brought = film.references.filter((r) => r.thing === made.id);
  return (
    <>
      {brought.length > 0 && <div className="sp-behind"><h2>What you brought</h2><RefList references={brought} index={index} here={made.id} steering={steering} /></div>}
      {made.pages.length > 0 && <div className="sp-behind"><h2>What the crew wrote</h2>{made.pages.map((p) => <Folded key={p.path} title={p.title} peek={p.text}><Markdown text={hours(p.text)} /></Folded>)}</div>}
    </>
  );
}
