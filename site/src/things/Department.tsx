/** A department of the studio, in a line or a row. It leads to its workshop. */
import { roomAt } from '../departments/address.ts';
import { Link } from '../ui/Link.tsx';
import { Face } from './Small.tsx';

export const Department = ({ id, title, as }: { id: string; title: string; as: 'row' | 'line' }) => (
  <Link to={roomAt(id)} className={`thing-${as}`}><Face as={as} icon="crew" name={title} /></Link>
);
