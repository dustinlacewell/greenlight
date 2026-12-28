/** A thing we own, made to be used again, in a line or a row. It leads to its card in the studio. */
import type { StudioPart } from '../../shared/types.ts';
import { ownedAt } from '../desk/studio/address.ts';
import { Link } from '../ui/Link.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { Face } from './Small.tsx';

export const Owned = ({ part, as }: { part: StudioPart; as: 'row' | 'line' }) => (
  <Link to={ownedAt(part.id)} className={`thing-${as}`}>
    <Face as={as} icon="made" name={part.title} picture={part.picture && <Thumb path={part.picture.path} v={part.picture.mtime} width={240} />} />
  </Link>
);
