/** One thing the patron brought. "Not this one" takes it back: the row stays, small, with its undo. */
import type { Reference } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';
import { AnyPart } from '../things/AnyPart.tsx';
import { Picture } from '../things/Picture.tsx';
import { when } from '../ui/format.ts';
import { plain } from '../ui/words.ts';
import { takeBack } from './takeBack.ts';

export function RefRow({ reference: r, index, here, steering }: { reference: Reference; index: Index; here?: string; steering: Steering }) {
  if (r.dropped) {
    return (
      <li className="dropped">
        <p>Not this one: {r.line}</p>
        <button onClick={() => void takeBack(steering, r.page, false)}>Undo</button>
      </li>
    );
  }
  return (
    <li>
      {r.picture ? (
        <Picture file={r.picture} v={r.mtime} as="still" says={r.line} />
      ) : (
        <a className="ref-picture a-link" href={r.link} target="_blank" rel="noreferrer noopener">
          {r.link ? new URL(r.link).hostname.replace(/^www\./, '') : 'link'}
        </a>
      )}
      <div>
        <p>{r.line}</p>
        {r.used?.map((u, i) => <p key={i} className="used">The crew used it: {plain(u.words)}{u.day && <time>{u.day}</time>}</p>)}
        <small>
          {r.thing !== here && <AnyPart id={r.thing} as="line" />}
          <span>{when(r.ts)}</span><span>from you</span>
        </small>
      </div>
      <button className="not-this" onClick={() => void takeBack(steering, r.page, true)}>Not this one</button>
    </li>
  );
}
