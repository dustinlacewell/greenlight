/** Adding a director from outside: a name of their own for it, and the file in which its program writes down what it does. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MOST_NAME } from '../../../shared/accounts.ts';
import { Act } from '../../console/Act.tsx';
import { SettingsPage, type Back } from '../SettingsPage.tsx';
import type { Known } from './useAccounts.ts';

interface Props { known: Known; back: Back; kinds: ReactNode; onAdded: (name: string) => void }

export function AddOutside({ known: { deed }, back, kinds, onAdded }: Props) {
  const [name, setName] = useState('');
  const [journal, setJournal] = useState('');
  const [wrong, setWrong] = useState<string>();
  const [adding, setAdding] = useState(false);
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => first.current?.querySelector('input')?.focus(), []);
  const ready = !!name.trim() && !adding;
  const add = async () => {
    setAdding(true);
    setWrong(undefined);
    try { await deed('account-add', { name: name.trim(), outside: journal.trim() ? { journal: journal.trim() } : {} }); onAdded(name.trim()); } catch (e) { setWrong((e as Error).message); setAdding(false); }
  };
  return (
    <SettingsPage title="Add account" back={back} telling={wrong ? { words: wrong, wrong: true } : undefined}>
      <form className="account-form" onSubmit={(e) => { e.preventDefault(); if (ready) void add(); }}>
        {kinds}
        <div ref={first} className="account-field"><label htmlFor="account-name">Name</label>
          <div className="settings-well settings-field"><input id="account-name" value={name} maxLength={MOST_NAME} autoComplete="off" onChange={(e) => setName(e.target.value)} /></div></div>
        <div className="account-field"><label htmlFor="account-journal">Journal</label>
          <div className="settings-well settings-field"><input id="account-journal" value={journal} placeholder="Optional: path to its log of commands" autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => setJournal(e.target.value)} /></div></div>
        <Act type="submit" filled="strong" className="account-main" disabled={!ready} busy={adding}>Add account</Act>
      </form>
    </SettingsPage>
  );
}
