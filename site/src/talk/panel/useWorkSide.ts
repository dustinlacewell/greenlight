/** On a wide desk the panel of all that goes on is a side of the talk. It is open until its key is pressed again, also on the next visit. */
import { useState } from 'react';
import type { SideOf } from '../../ui/side/side.ts';
import { useRoomy } from '../../ui/useNarrow.ts';

export const WORK: SideOf = { id: 'work', at: 'right', name: 'the work panel', first: 410, least: 330, most: 0.35 };
const KEY = 'greenlight.work.open';
const was = () => { try { return localStorage.getItem(KEY) === 'yes'; } catch { return false; } };

export interface WorkSide { /** there is room for it */ fits: boolean; open: boolean; turn: () => void }
export function useWorkSide(): WorkSide {
  const fits = useRoomy();
  const [wanted, setWanted] = useState(was);
  const turn = () => { try { localStorage.setItem(KEY, wanted ? 'no' : 'yes'); } catch { /* it lasts as long as the page */ } setWanted(!wanted); };
  return { fits, open: fits && wanted, turn };
}
