/** Takes the line that somebody sent, and connects. */
import { useEffect, useRef, useState } from 'react';
import { readInvite } from '../../../../core/formats/peers.ts';
import { Act } from '../../console/Act.tsx';
import { SettingsPage, type Back, type Telling } from '../SettingsPage.tsx';
import { isUsable, NameField } from './NameField.tsx';
import type { Known } from './usePeers.ts';

function faultOf(line: string): string | undefined {
  if (!line.trim()) return undefined;
  try { readInvite(line); return undefined; } catch (e) { return (e as Error).message; }
}

export function PastePage({ known: { now, ask }, back, onMet }: { known: Known; back: Back; onMet: (name: string) => void }) {
  const [line, setLine] = useState('');
  const [as, setAs] = useState(now?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [telling, setTelling] = useState<Telling>();
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => first.current?.querySelector('input')?.focus(), []);
  const fault = faultOf(line);
  const ready = !!line.trim() && !fault && isUsable(as) && !busy;
  const connect = async () => {
    setBusy(true);
    setTelling({ words: 'Looking for them. This can take half a minute.' });
    try { onMet((await ask('join', { line, as: as.trim() })).name); } catch (e) { setTelling({ words: (e as Error).message, wrong: true }); setBusy(false); }
  };
  return (
    <SettingsPage title="Paste an invite" back={back} telling={telling}>
      <form className="account-form" onSubmit={(e) => { e.preventDefault(); if (ready) void connect(); }}>
        <div ref={first} className="account-field"><label htmlFor="peer-line">Invite</label>
          <div className={`settings-well settings-field${fault ? ' is-wrong' : ''}`}><input id="peer-line" value={line} placeholder="greenlight-peer:…" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!fault || undefined} aria-describedby="peer-fault" onChange={(e) => { setTelling(undefined); setLine(e.target.value); }} /></div></div>
        <p id="peer-fault" className="account-answer is-wrong" role="status">{fault}</p>
        <NameField value={as} onChange={setAs} />
        <Act type="submit" filled="strong" className="account-main" disabled={!ready} busy={busy}>Connect</Act>
      </form>
    </SettingsPage>
  );
}
