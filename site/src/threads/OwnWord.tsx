/** What stands under words of theirs from their own pages: that they may not be whole, what came before they finished, that no answer is there yet, and the way to go on with them. */
import type { Entry } from '../../shared/types.ts';
import { goOn } from '../deck/goOn.ts';
import { lastWord, wordMark } from '../deck/last.ts';
import { production } from '../production.ts';
import { Clip } from '../things/Clip.tsx';
import { useHere } from '../things/here.tsx';
import { clipAfter } from '../film/came.ts';
import { Link } from '../ui/Link.tsx';
import { plain } from '../ui/words.ts';

export function OwnWord({ e }: { e: Entry }) {
  const { index } = useHere();
  const mark = wordMark(e);
  return (
    <>
      {mark && <p className="th-did">{mark}</p>}
      {e.note?.before && <p className="th-did">Answered before you finished it: {plain(e.note.before)}</p>}
      {e.note && !e.note.done && <p className="th-did">The director has not answered yet.</p>}
      {!production.readonly && e.links[0] && e === lastWord(index.talk(e.links[0])) && <button type="button" className="th-reply" onClick={() => goOn(e.again!)}>Go on writing</button>}
    </>
  );
}

/** Under the answer to a verdict: the film that was shown after it, or the choice it stands in. */
export function CameAfter({ e }: { e: Entry }) {
  const { film, index } = useHere();
  const after = e.came && clipAfter(e, index, film.choices, film.waiting);
  if (!after) return null;
  return after.choice ? <Link to={`/choose/${encodeURIComponent(after.choice)}`}>Choose between them</Link> : <Clip file={after.file} as="line" says="Watch it" />;
}
