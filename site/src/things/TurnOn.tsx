/** The two arrows at the sides of what is opened, and for a film the arrow keys. A picture listens for keys and fingers itself. */
import { Icon } from '../deck/icons.tsx';
import type { Along } from './along.ts';
import { useTurn } from './useTurn.ts';

export const Arrows = ({ along }: { along?: Along }) => (along ? (
  <>
    {along.before && <button type="button" className="turn-on is-back" title="The one before (left arrow)" aria-label="The one before" onClick={() => along.turn(-1)}><Icon name="onward" size={20} /></button>}
    {along.after && <button type="button" className="turn-on is-on" title="The next one (right arrow)" aria-label="The next one" onClick={() => along.turn(1)}><Icon name="onward" size={20} /></button>}
  </>
) : null);

export function TurnOn({ along }: { along?: Along }) {
  useTurn(along?.turn, false);
  return <Arrows along={along} />;
}
