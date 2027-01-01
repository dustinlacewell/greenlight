/** What happens with the peers is said in passing (toast/) on whatever page they are by then. */
import { useEffect } from 'react';
import type { PeersNow } from '../../../shared/peers.ts';
import { production } from '../../production.ts';
import { toasts } from '../../toast/toasts.ts';
import { answerOf } from '../answerOf.ts';
import { openSettings } from '../address.ts';
import { heardOf, newsOf, type Heard } from './news.ts';

export const STATE = '/api/peers/state';
/** ms: the page of the peers itself looks more often, and what it sees is told as well */
const BEAT = 10_000;

let heard: Heard | undefined;
/** counts what was heard: a look that was overtaken by another says nothing */
let times = 0;
/** Each look at the peers goes through here, whoever asked for it. The first one tells nothing: it is how things stand. */
export function hear(now: PeersNow): void {
  times++;
  if (heard) {
    for (const { key, words, wrong, opens } of newsOf(heard, now)) {
      toasts.tell(key, { words, kind: wrong ? 'wrong' : 'done', act: opens ? { name: 'Open', do: () => openSettings('peers') } : undefined });
    }
  }
  heard = heardOf(now, heard);
}

export function usePeersTold(): void {
  useEffect(() => {
    if (production.readonly) return;
    const look = () => {
      if (document.hidden) return;
      const mine = times;
      answerOf<PeersNow>(fetch(STATE)).then((now) => { if (mine === times) hear(now); }, () => { /* that the site is away has its own toast */ });
    };
    look();
    const beat = setInterval(look, BEAT);
    return () => clearInterval(beat);
  }, []);
}
