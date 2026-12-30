/** The film as the server has it, fetched anew when the server says it changed. */
import { useEffect, useState } from 'react';
import type { State } from '../shared/types.ts';
import { follow } from './follow.ts';
import { feed } from './heart/store.ts';
import { bringUploads } from './shot/away.ts';

export function useFilm(): { film?: State; lost: boolean } {
  const [film, setFilm] = useState<State>();
  const [lost, setLost] = useState(false);
  useEffect(() => follow((next) => { feed(next.hearts); bringUploads(next.youtube); setFilm(next); }, setLost), []);
  return { film, lost };
}
