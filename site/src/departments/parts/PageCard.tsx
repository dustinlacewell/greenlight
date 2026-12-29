/** A page as a card: its picture where it has one, its name, and the line that says what stands on it. */
import type { Pic } from '../../../server/departments/shapes.ts';
import { Face } from '../../screen/Face.tsx';
import { Go } from '../Go.tsx';
import { mediaOfPic } from '../shot-of.ts';

export const PageCard = ({ to, name, what, picture }: { to: string; name: string; what?: string; picture?: Pic }) => (picture ? (
  <Go to={to} className="ed-card" title={what}><i><Face film={mediaOfPic(picture)} /></i><p><b>{name}</b></p>{what && <span className="card-says">{what}</span>}</Go>
) : <Go to={to} className="dp-line"><b>{name}</b>{what && <span>{what}</span>}</Go>);
