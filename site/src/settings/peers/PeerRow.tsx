/** One peer in the list: its name and whether it is there, what it shares and what we took, and the way to its own page. */
import { Act } from '../../console/Act.tsx';
import type { PeerRow as Peer } from '../../../shared/peers.ts';
import { calledOf, sharesOf, stateOf, tookOf } from './words.ts';

export function PeerRow({ peer, runs, onOpen }: { peer: Peer; runs: boolean; onOpen: () => void }) {
  const name = calledOf(peer.name);
  const wrong = peer.trouble === 'unknown' || peer.trouble === 'bad';
  return (
    <li className={`peer${peer.here ? ' is-here' : ''}${wrong ? ' is-wrong' : ''}`}>
      <div className="peer-name"><b>{name}</b><span role="status">{stateOf(peer, runs)}</span></div>
      <div className="peer-has"><span>{sharesOf(peer)}</span><span className={peer.better ? 'is-better' : undefined}>{tookOf(peer)}</span></div>
      <Act sign="onward" title="Open" data-from={`peer-${peer.name}`} aria-label={`Open ${name}`} onClick={onOpen} />
    </li>
  );
}
