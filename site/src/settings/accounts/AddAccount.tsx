/** Adding an account: its folder, at once a plain answer about that folder, and a name. It asks for no password and no key. */
import { useEffect, useRef, useState } from 'react';
import { MOST_NAME, type Checked } from '../../../shared/accounts.ts';
import { Lens } from '../../console/Cap.tsx';
import { Act } from '../../console/Act.tsx';
import { IconAct } from '../IconAct.tsx';
import { SettingsPage, type Back } from '../SettingsPage.tsx';
import { Command } from './Command.tsx';
import type { Known } from './useAccounts.ts';
import { answerOf, nameFrom } from './words.ts';

/** a hand that types is not asked at each letter, in ms */
const RESTS = 450;
interface Props { known: Known; back: Back; onAdded: (name: string) => void }

export function AddAccount({ known: { check, deed }, back, onAdded }: Props) {
  const [folder, setFolder] = useState('');
  const [own, setOwn] = useState<string>();
  const [checked, setChecked] = useState<Checked>();
  const [checking, setChecking] = useState(false);
  const [again, setAgain] = useState(0);
  const [wrong, setWrong] = useState<string>();
  const [adding, setAdding] = useState(false);
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => first.current?.querySelector('input')?.focus(), []);
  const name = own ?? nameFrom(folder);
  const asked = folder.trim();
  useEffect(() => {
    setWrong(undefined);
    if (!asked) { setChecked(undefined); setChecking(false); return; }
    let live = true;
    setChecking(true);
    const later = setTimeout(() => {
      check(asked).then((c) => { if (live) setChecked(c); }, (e: Error) => { if (live) { setChecked(undefined); setWrong(e.message); } })
        .finally(() => { if (live) setChecking(false); });
    }, again ? 0 : RESTS);
    return () => { live = false; clearTimeout(later); };
  }, [asked, again, check]);

  const answer = checked && answerOf(checked);
  const bad = !checking && !!answer && !answer.good;
  const ready = !checking && !!answer?.good && !!name.trim() && !adding;
  const add = async () => {
    setAdding(true);
    try { await deed('account-add', { name: name.trim(), folder: asked }); onAdded(name.trim()); } catch (e) { setWrong((e as Error).message); setAdding(false); }
  };
  return (
    <SettingsPage title="Add account" back={back} telling={wrong ? { words: wrong, wrong: true } : undefined}>
      <form className="account-form" onSubmit={(e) => { e.preventDefault(); if (ready) void add(); }}>
        <div ref={first} className="account-field"><label htmlFor="account-folder">Its folder</label>
          <div className={`settings-well settings-field${bad ? ' is-wrong' : ''}`}><input id="account-folder" value={folder} placeholder="~/.claude-second" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={bad || undefined} aria-describedby="account-answer" onChange={(e) => { setAgain(0); setFolder(e.target.value); }} /></div></div>
        <p id="account-answer" className={`account-answer${bad ? ' is-wrong' : ''}`} role="status">{asked && !wrong && (bad ? answer.words : <><Lens lit busy={checking} />{checking ? 'Looking' : answer?.words}</>)}</p>
        <div className="account-field"><label htmlFor="account-name">Name</label>
          <div className="settings-well settings-field"><input id="account-name" value={name} maxLength={MOST_NAME} autoComplete="off" onChange={(e) => setOwn(e.target.value)} /></div></div>
        <Act type="submit" filled="strong" className="account-main" disabled={!ready} busy={adding}>Add</Act>
      </form>
      {asked && checked?.command && (
        <section className="account-foot" aria-label="Sign in">
          <p>To sign in, run this line in a terminal. You can do it later too.</p>
          <Command line={checked.command} />
          <IconAct sign="again" name="Check again" words disabled={checking} onClick={() => setAgain((n) => n + 1)} />
        </section>
      )}
    </SettingsPage>
  );
}
