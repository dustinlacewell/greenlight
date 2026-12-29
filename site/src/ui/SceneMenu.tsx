/** Shows what is of one scene. Not there where there is nothing to choose. */
import type { Place } from '../heart/hearts.ts';

export const SceneMenu = ({ places, on, onPick }: { places: Place[]; on?: string; onPick: (id: string) => void }) => (places.length > 0 ? (
  <select aria-label="Which scene" value={on ?? ''} onChange={(e) => onPick(e.target.value)}>
    <option value="">All scenes</option>
    {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
  </select>
) : null);
