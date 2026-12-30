/** The page of one account: its name, its folder, how to sign in where it is signed out, and the way off the list. */
import { useEffect, useRef, useState } from 'react';
import { MOST_NAME, type Account } from '../../../shared/accounts.ts';
import { Act } from '../../console/Act.tsx';
import { IconAct } from '../IconAct.tsx';
import { SettingsPage, type Back, type Telling } from '../SettingsPage.tsx';
import { Command } from './Command.tsx';
import type { Known } from './useAccounts.ts';
import { stateOf } from './words.ts';

interface Props { account: Account; known: Known; back: Back; onGone: (words: string) => void }

export function OneAccount({ account: a, known: { deed }, back, onGone }: Props) {
  const [name, setName] = useState(a.name);
  const [telling, setTelling] = useState<Telling>();
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => first.current?.querySelector('input')?.focus(), []);
  const changed = !!name.trim() && name.trim() !== a.name;
  const tried = (job: Promise<unknown>, done: () => void) => {
    setBusy(true);
    setTelling(undefined);
    void job.then(done, (e: Error) => setTelling({ words: e.message, wrong: true })).finally(() => setBusy(false));
  };
  const save = () => tried(deed('account-rename', { id: a.id, name: name.trim() }), () => setTelling({ words: 'Saved.' }));
  const takeOff = () => tried(deed('account-remove', { id: a.id }), () => onGone(`${a.name} is off the list. Its folder stays.`));
  const why = a.fixed ? 'This is the usual account of this computer. It stays on the list.' : a.inUse ? 'It is in use. Switch to another one first.' : 'Its folder and its login stay as they are.';
  return (
    <SettingsPage title={a.name} back={back} telling={telling}>
      <form className="account-form" onSubmit={(e) => { e.preventDefault(); if (changed && !busy) save(); }}>
        <div ref={first} className="account-field"><label htmlFor="account-name">Name</label>
          <div className="settings-well settings-field"><input id="account-name" value={name} maxLength={MOST_NAME} autoComplete="off" onChange={(e) => setName(e.target.value)} />
            <Act filled type="submit" disabled={!changed || busy}>Save</Act></div></div>
        <div className="account-field"><span>Its folder</span><p className="account-folder">{a.folder}</p></div>
        <div className="account-field"><span>Login</span><p role="status">{a.state === 'signed-out' ? 'Not signed in. Run this line in a terminal:' : stateOf(a)}</p></div>
        <div className="account-command">{a.state === 'signed-out' && a.command && <Command line={a.command} />}</div>
      </form>
      <div className="account-foot is-off">
        <IconAct sign="trash" name="Take off the list" words className="is-danger" disabled={a.fixed || a.inUse || busy} onClick={takeOff} />
        <p>{why}</p>
      </div>
    </SettingsPage>
  );
}
