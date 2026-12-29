/** One thing the patron brought, as a card: the picture or the link, what it is for, their words, and what the crew used it for. "Not this one" takes it back; the card stays, with its undo. */
import type { Reference } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import { production } from '../production.ts';
import { Blank } from '../screen/Blank.tsx';
import type { Steering } from '../steering.ts';
import { FileCard } from '../things/FileCard.tsx';
import { plain } from '../ui/words.ts';
import { siteOf } from './site-of.ts';
import { takeBack } from './takeBack.ts';

const Turn = ({ steering, page, out, children }: { steering: Steering; page: string; out: boolean; children: string }) =>
  (production.readonly ? null : <button type="button" className="ref-turn" onClick={() => void takeBack(steering, page, out)}>{children}</button>);

export function RefCard({ reference: r, index, steering }: { reference: Reference; index: Index; steering: Steering }) {
  if (r.dropped) return <><div className="ed-card gone"><Blank>Not this one</Blank><p><b title={r.line}>{r.line}</b></p></div><Turn steering={steering} page={r.page} out={false}>Undo</Turn></>;
  const name = index.nameOf(r.thing);
  const said = (
    <>
      {r.line && <p className="card-says" title={r.line}>{r.line}</p>}
      {r.used?.map((u, i) => <p key={i} className="card-says used" title={plain(u.words)}>The crew used it: {plain(u.words)}</p>)}
      <Turn steering={steering} page={r.page} out>Not this one</Turn>
    </>
  );
  if (r.picture) return <FileCard file={r.picture} mtime={r.mtime} name={name}>{said}</FileCard>;
  return <><a className="ed-card" href={r.link} target="_blank" rel="noreferrer noopener"><Blank>{siteOf(r.link)}</Blank><p><b title={name}>{name}</b></p></a>{said}</>;
}
