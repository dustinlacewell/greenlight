/** The form to say or to bring something, opened beside the list it adds to. It has an address (`?to=film`), so that the page of a shot can lead to it with the shot chosen. */
import type { State } from '../../../shared/types.ts';
import type { Index } from '../../film-index.ts';
import { production } from '../../production.ts';
import type { Route } from '../../route.ts';
import { Beside } from '../../ui/Beside.tsx';
import { Link } from '../../ui/Link.tsx';
import { SayForm, type First } from './SayForm.tsx';

/** Who only looks is offered no form. */
export const SayButton = ({ at, name }: { at: string; name: string }) => (production.readonly ? null : <Link className="part-do" to={`${at}?to=film`}>{name}</Link>);

interface Props { film: State; index: Index; route: Route; at: string; name: string; first: First }

export function SayBeside({ film, index, route, at, name, first }: Props) {
  const to = route.query.get('to');
  if (to === null || production.readonly) return null;
  const start = index.scene(to) || index.shot(to) ? to : 'film';
  return <Beside name={name} close={at}><SayForm key={start} film={film} index={index} start={start} asked first={first} /></Beside>;
}
