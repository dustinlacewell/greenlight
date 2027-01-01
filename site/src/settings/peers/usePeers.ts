/** The peers as the site knows them, asked for again while the window is open: what happens elsewhere shows here by itself. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Choice, Invited, PeerPage, PeersNow, Read } from '../../../shared/peers.ts';
import { TOKEN_HEADER } from '../../../shared/director.ts';
import { answerOf } from '../answerOf.ts';
import { hear, STATE } from './told.ts';

const DOOR = '/api/peers/';
/** ms */
const BEAT = 2000;

interface Asks {
  invite: { given: { as: string }; answer: Invited };
  join: { given: { line: string; as: string }; answer: { name: string } };
  peer: { given: { name: string }; answer: PeerPage };
  choice: { given: { share?: string[] }; answer: Choice };
  read: { given: { path: string }; answer: Read };
  withdraw: { given: { id: string }; answer: PeersNow };
  remove: { given: { name: string }; answer: PeersNow };
  share: { given: { share: string[] }; answer: PeersNow };
}
const CHANGES = ['withdraw', 'remove', 'share'];
export interface Known {
  now?: PeersNow;
  /** why there is no answer now */
  lost?: string;
  /** says no with a plain sentence */
  ask: <W extends keyof Asks>(what: W, given: Asks[W]['given']) => Promise<Asks[W]['answer']>;
}

export function usePeers(): Known {
  const [now, setNow] = useState<PeersNow>();
  const [lost, setLost] = useState<string>();
  const token = useRef('');
  /** counts what was asked: an answer that was overtaken is not shown */
  const asked = useRef(0);
  const look = useCallback(async () => {
    const mine = ++asked.current;
    try {
      const next = await answerOf<PeersNow>(fetch(STATE));
      token.current = next.token ?? token.current;
      if (mine === asked.current) { setNow(next); setLost(undefined); hear(next); }
    } catch (e) { if (mine === asked.current) setLost((e as Error).message); }
  }, []);
  const ask: Known['ask'] = useCallback(async (what, given) => {
    const said = await answerOf<Asks[typeof what]['answer']>(fetch(DOOR + what, { method: 'POST', headers: { 'Content-Type': 'application/json', [TOKEN_HEADER]: token.current }, body: JSON.stringify(given) }));
    if (CHANGES.includes(what)) { asked.current++; setNow(said as PeersNow); hear(said as PeersNow); } else if (what === 'join') await look();
    return said;
  }, [look]);
  useEffect(() => {
    void look();
    const beat = setInterval(() => { if (!document.hidden) void look(); }, BEAT);
    return () => clearInterval(beat);
  }, [look]);
  return { now, lost, ask };
}
