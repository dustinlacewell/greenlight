/** Makes the one line that lets another production in, and turns to that peer when it has come. */
import { useEffect, useRef, useState } from 'react';
import type { Invited } from '../../../shared/peers.ts';
import { Act } from '../../console/Act.tsx';
import { Command } from '../accounts/Command.tsx';
import { SettingsPage, type Back, type Telling } from '../SettingsPage.tsx';
import { isUsable, NameField } from './NameField.tsx';
import type { Known } from './usePeers.ts';
import { until } from './words.ts';

export function InvitePage({ known: { now, ask }, back, onMet }: { known: Known; back: Back; onMet: (name: string) => void }) {
  const [as, setAs] = useState(now?.name ?? '');
  const [made, setMade] = useState<Invited>();
  const [busy, setBusy] = useState(false);
  const [telling, setTelling] = useState<Telling>();
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => first.current?.querySelector('input')?.focus(), [made]);
  const came = made && now?.joined[made.id];
  useEffect(() => { if (came) onMet(came); }, [came]);
  const tried = (job: Promise<void>) => { setBusy(true); setTelling(undefined); void job.catch((e: Error) => setTelling({ words: e.message, wrong: true })).finally(() => setBusy(false)); };
  const make = () => tried(ask('invite', { as: as.trim() }).then(setMade));
  const withdraw = () => tried(ask('withdraw', { id: made!.id }).then(back.onBack));
  return (
    <SettingsPage title="Invite" back={back} telling={telling ?? (made ? { words: 'Waiting for them. This page turns to them when they have joined.' } : undefined)}>
      <div ref={first}>
        {made ? (
          <div className="peers-line">
            <p>Send this line to them, and to nobody else. They paste it in their Greenlight, in Settings, Peers.</p>
            <Command line={made.line} name="Invite" />
            <div className="peers-foot"><p>Works once, until {until(Date.parse(made.until))}</p><Act filled disabled={busy} onClick={withdraw}>Withdraw</Act></div>
          </div>
        ) : (
          <form className="account-form" onSubmit={(e) => { e.preventDefault(); if (isUsable(as) && !busy) make(); }}>
            <NameField value={as} onChange={setAs} />
            <Act type="submit" filled="strong" className="account-main" disabled={!isUsable(as) || busy} busy={busy}>Make the invite</Act>
          </form>
        )}
      </div>
    </SettingsPage>
  );
}
