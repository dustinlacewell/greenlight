/** What came of one thing they said: the crew's line or its answer to a note. Where there is none yet, nothing says so. */
import type { Entry, State } from '../../shared/types.ts';
import { CameLine } from '../film/CameLine.tsx';
import type { Index } from '../film-index.ts';
import { plain } from '../ui/words.ts';

export function Answered({ e, film, index }: { e: Entry; film: State; index: Index }) {
  if (e.came) return <CameLine key={e.came.ts} e={e} film={film} index={index} />;
  if (e.note?.done) return <p className="came"><b>Answer</b><span>{plain(e.note.answer || 'Done.')}</span></p>;
  return e.note?.before ? <p className="came"><b>Before you finished it</b><span>{plain(e.note.before)}</span></p> : null;
}
