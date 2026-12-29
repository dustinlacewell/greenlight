/** The bets, asked for again when the film changes, when they come back to the page, and each half minute: a new bet changes no other page. */
import { useEffect, useState } from 'react';
import type { Bets } from '../../../server/model/bets.ts';
import type { State } from '../../../shared/types.ts';

export function useBets(film: State): { bets?: Bets; lost: boolean } {
  const [bets, setBets] = useState<Bets>();
  const [lost, setLost] = useState(false);
  const [back, setBack] = useState(0);
  useEffect(() => {
    const on = () => setBack((n) => n + 1);
    window.addEventListener('focus', on);
    const beat = setInterval(on, 30_000);
    return () => { window.removeEventListener('focus', on); clearInterval(beat); };
  }, []);
  useEffect(() => {
    let gone = false;
    fetch('/api/studio/bets')
      .then((r) => (r.ok ? (r.json() as Promise<Bets>) : Promise.reject(new Error())))
      .then((b) => { if (!gone) { setBets(b); setLost(false); } }, () => { if (!gone) setLost(true); });
    return () => { gone = true; };
  }, [film, back]);
  return { bets, lost };
}
