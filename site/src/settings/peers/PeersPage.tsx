/** Other productions, on this computer or another, that learn from this one and it from them: what we share, who they are, and behind it the page of each deed. */
import { useEffect, useRef, useState } from 'react';
import { Act } from '../../console/Act.tsx';
import { SettingsPage, type Telling } from '../SettingsPage.tsx';
import { InvitePage } from './InvitePage.tsx';
import { OnePeer } from './OnePeer.tsx';
import { PastePage } from './PastePage.tsx';
import { PeerRow } from './PeerRow.tsx';
import { SharePage } from './SharePage.tsx';
import { usePeers } from './usePeers.ts';
import { shareOf, until } from './words.ts';
import './peers.css';

type At = { on: 'list' | 'invite' | 'paste' | 'share' } | { on: 'one'; name: string };

export function PeersPage() {
  const known = usePeers();
  const { now, lost, ask } = known;
  const [at, setAt] = useState<At>({ on: 'list' });
  const [last, setLast] = useState<Telling>();
  const page = useRef<HTMLDivElement>(null);
  const cameFrom = useRef('');
  const go = (next: At, from = '') => { if (from) cameFrom.current = from; setLast(undefined); setAt(next); };
  // Back on the list the focus is at the key it went from.
  const on = at.on;
  useEffect(() => {
    if (on !== 'list' || !cameFrom.current) return;
    page.current?.querySelector<HTMLElement>(`[data-from="${cameFrom.current}"]`)?.focus();
    cameFrom.current = '';
  }, [on]);
  const toList = () => go({ on: 'list' });
  const back = { words: 'Peers', onBack: toList };
  const withdraw = (id: string) => { ask('withdraw', { id }).catch((e: Error) => setLast({ words: e.message, wrong: true })); };
  const met = (name: string) => { go({ on: 'one', name }); };
  const one = at.on === 'one' ? now?.peers.find((peer) => peer.name === at.name) : undefined;

  const none = now && !now.peers.length && !now.invites.length;
  const stops = now && (now.trouble ?? (now.runs ? undefined : 'Other computers are reached only while Greenlight runs for good: pnpm start in its folder site.'));
  const telling: Telling | undefined = lost && now ? { words: lost, wrong: true } : last ?? (stops ? { words: stops, wrong: true } : undefined);
  const side = (
    <div className="peers-keys">
      <Act sign="plus" filled data-from="invite" disabled={!now || !!stops} onClick={() => go({ on: 'invite' }, 'invite')}>Invite</Act>
      <Act sign="enter" filled data-from="paste" disabled={!now || !!stops} onClick={() => go({ on: 'paste' }, 'paste')}>Paste an invite</Act>
    </div>
  );
  return (
    <div className="settings-holds" ref={page} onKeyDown={(e) => { if (e.key === 'Escape' && at.on !== 'list') { e.preventDefault(); e.stopPropagation(); toList(); } }}>
      {now && at.on === 'invite' ? <InvitePage known={known} back={back} onMet={met} />
        : now && at.on === 'paste' ? <PastePage known={known} back={back} onMet={met} />
          : now && at.on === 'share' ? <SharePage known={known} back={back} onShared={toList} />
            : one && now ? <OnePeer key={one.name} peer={one} runs={now.runs} known={known} back={back} onGone={toList} />
              : (
                <SettingsPage title="Peers" telling={telling} side={side}>
                  {!now ? <p className="accounts-none" role="status">{lost ?? 'Loading…'}</p> : <>
                    <section className="peers-share settings-well" aria-label="What you share">
                      <div className="peer-name"><b>What you share</b><span role="status">{shareOf(now.share)}</span></div>
                      <Act filled data-from="share" onClick={() => go({ on: 'share' }, 'share')}>Choose</Act>
                    </section>
                    {none ? <p className="peers-none">A peer is another production, of a friend or your own, that may read the craft you share, as you may read theirs. Invite one, or paste the invite you were sent.</p> : (
                      <ul className="peers settings-well" aria-label="Peers">
                        {now.peers.map((peer) => <PeerRow key={peer.name} peer={peer} runs={now.runs} onOpen={() => go({ on: 'one', name: peer.name }, `peer-${peer.name}`)} />)}
                        {now.invites.map(({ id, until: ends }) => (
                          <li key={id} className="peer is-invite">
                            <div className="peer-name"><b>Open invite</b><span>Works once, until {until(ends)}</span></div>
                            <Act filled aria-label={`Withdraw the invite that works until ${until(ends)}`} onClick={() => withdraw(id)}>Withdraw</Act>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>}
                </SettingsPage>
              )}
    </div>
  );
}
