/** The page of one account: its name, its folder or its journal, how to sign in where it is signed out, and the way off the list. */
import { useEffect, useRef, useState } from 'react';
import { MOST_NAME, type Account } from '../../../shared/accounts.ts';
import { Act } from '../../console/Act.tsx';
import { SettingsPage, type Back, type Telling } from '../SettingsPage.tsx';
import { Command } from './Command.tsx';
import { JournalField } from './JournalField.tsx';
import type { Known } from './useAccounts.ts';
import { stateOf } from './words.ts';

interface Props { account: Account; known: Known; back: Back; onGone: (words: string) => void }

export function OneAccount({ account: a, known: { deed }, back, onGone }: Props) {
  const [name, setName] = useState(a.name);
  const [journal, setJournal] = useState(a.outside?.journal ?? '');
  const [telling, setTelling] = useState<Telling>();
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => first.current?.querySelector('input')?.focus(), []);
  const changed = !!name.trim() && (name.trim() !== a.name || (!!a.outside && journal.trim() !== (a.outside.journal ?? '')));
  const tried = (job: Promise<unknown>, done: () => void) => {
    setBusy(true);
    setTelling(undefined);
    void job.then(done, (e: Error) => setTelling({ words: e.message, wrong: true })).finally(() => setBusy(false));
  };
  const save = () => tried(deed('account-change', { id: a.id, name: name.trim(), ...(a.outside ? { journal: journal.trim() } : {}) }), () => setTelling({ words: 'Saved.' }));
  const takeOff = () => tried(deed('account-remove', { id: a.id }), () => onGone(`${a.name} removed.`));
  const why = a.fixed ? 'The standard account of this computer cannot be removed.' : a.inUse ? 'In use. Switch to another account first.' : a.outside ? 'Only from this list.' : 'Only from this list. The folder and its login stay.';
  return (
    <SettingsPage title={a.name} back={back} telling={telling}>
      <form className="account-form" onSubmit={(e) => { e.preventDefault(); if (changed && !busy) save(); }}>
        <div ref={first} className="account-field"><label htmlFor="account-name">Name</label>
          <div className="settings-well settings-field"><input id="account-name" value={name} maxLength={MOST_NAME} autoComplete="off" onChange={(e) => setName(e.target.value)} />
            <Act filled type="submit" disabled={!changed || busy}>Save</Act></div></div>
        {a.outside ? <JournalField value={journal} onChange={setJournal} /> : <>
        <div className="account-field"><span>Folder</span><p className="account-folder">{a.folder}</p></div>
        <div className="account-field"><span>Login</span><p role="status">{a.state === 'signed-out' ? 'Signed out. Run this in a terminal to sign in:' : stateOf(a)}</p></div>
        <div className="account-command">{a.state === 'signed-out' && a.command && <Command line={a.command} />}</div></>}
      </form>
      <div className="account-foot is-off">
        <Act filled danger disabled={a.fixed || a.inUse || busy} onClick={takeOff}>Remove</Act>
        <p>{why}</p>
      </div>
    </SettingsPage>
  );
}
