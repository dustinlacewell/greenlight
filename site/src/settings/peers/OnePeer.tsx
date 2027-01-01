/** The page of one peer: whether it is there, what it shares, what of it we took, and the way to part. */
import { useEffect, useState } from 'react';
import type { PeerPage, PeerRow } from '../../../shared/peers.ts';
import { Act } from '../../console/Act.tsx';
import { countOf } from '../../ui/format.ts';
import { SettingsPage, type Back, type Telling } from '../SettingsPage.tsx';
import type { Known } from './usePeers.ts';
import { calledOf, sharesOf, stateOf } from './words.ts';

export function OnePeer({ peer, runs, known: { ask }, back, onGone }: { peer: PeerRow; runs: boolean; known: Known; back: Back; onGone: () => void }) {
  const [page, setPage] = useState<PeerPage>();
  const [asks, setAsks] = useState(false);
  const [telling, setTelling] = useState<Telling>();
  const name = calledOf(peer.name);
  useEffect(() => { ask('peer', { name: peer.name }).then(setPage, () => { /* the list says that the site is away */ }); }, [ask, peer.name, peer.files, peer.taken, peer.better, peer.last]);
  const remove = () => { ask('remove', { name: peer.name }).then(onGone, (e: Error) => setTelling({ words: e.message, wrong: true })); };
  return (
    <SettingsPage title={name} back={back} telling={telling ?? (peer.words && !peer.here ? { words: peer.words, wrong: peer.trouble !== 'away' } : undefined)}>
      <p className="peers-head" role="status">{[stateOf(peer, runs), sharesOf(peer)].filter(Boolean).join('. ')}</p>
      {!!page?.things.length && (
        <ul className="peers-things settings-well" aria-label={`What ${name} shares`}>
          {page.things.map((thing) => (
            <li key={thing.name}><span>{thing.name}</span><span className={thing.better ? 'is-better' : undefined}>{thing.better ? 'Better now' : thing.taken ? 'Taken' : thing.files > 1 && countOf(thing.files, 'file')}</span></li>
          ))}
        </ul>
      )}
      <div className="account-foot is-off">
        {asks ? <div className="peers-sure"><Act filled danger onClick={remove}>Yes, remove</Act><Act filled onClick={() => setAsks(false)}>Keep</Act></div>
          : <Act filled danger onClick={() => setAsks(true)}>Remove</Act>}
        <p>{asks ? `Remove ${name}? You need a new invite to connect again.` : 'After that, neither of you can read the other. What was taken stays.'}</p>
      </div>
    </SettingsPage>
  );
}
