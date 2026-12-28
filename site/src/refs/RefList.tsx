/** What the patron brought, one row each: the picture or the link, their words, what it is for and the day. */
import type { Reference } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';
import { RefRow } from './RefRow.tsx';

/** `here`: the thing whose page this is, which a row need not name again. */
export function RefList({ references, index, here, steering }: { references: Reference[]; index: Index; here?: string; steering: Steering }) {
  return (
    <ul className="ref-list">
      {references.map((r) => <RefRow key={r.page} reference={r} index={index} here={here} steering={steering} />)}
    </ul>
  );
}
