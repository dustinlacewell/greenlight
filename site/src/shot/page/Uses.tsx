/** Beneath the versions: the elements it is made with, as cards; and on an element's page what uses it. Nothing stands where a list is empty. */
import type { Cut } from '../../../shared/cut.ts';
import { elementAddress, fromHere, userAddress } from '../../element/address.ts';
import { faceOf } from '../../element/versions.ts';
import type { Index, Versioned } from '../../film-index.ts';
import { CardSet } from '../../room/Cards.tsx';
import type { Lying } from '../../room/lying.ts';
import { go } from '../../route.ts';
import { Link } from '../../ui/Link.tsx';

interface Props { index: Index; made: Versioned; stands: Cut['stands']; /** how one came to this page */ from: string[] }

export function Uses({ index, made, stands, from }: Props) {
  const elements = index.madeWith(made).map((e): Lying => ({ id: e.id, media: faceOf(e, stands), name: e.name, title: e.name }));
  const users = index.usedBy(made.id);
  const open = ({ id }: Lying) => go(elementAddress(id!, fromHere(index, made.id, from)));
  return (
    <>
      {elements.length > 0 && <><h2>Elements</h2><CardSet things={elements} name="Elements" columns={elements.length} onOpen={open} whole /></>}
      {users.length > 0 && <><h2>Used in</h2><ul className="sp-used">{users.map((u) => <li key={u.id}><Link to={userAddress(index, u.id, from)}>{u.name}</Link></li>)}</ul></>}
    </>
  );
}
