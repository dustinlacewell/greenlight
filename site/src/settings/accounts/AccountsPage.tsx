/** What the director can run on, accounts of Claude Code and directors from outside: the list, and behind it the page of one account and the page that adds one. */
import { useEffect, useRef, useState } from 'react';
import type { Accounts, Waiting } from '../../../shared/accounts.ts';
import { Act } from '../../console/Act.tsx';
import { SettingsPage, type Telling } from '../SettingsPage.tsx';
import { AccountRow } from './AccountRow.tsx';
import { AddAccount } from './AddAccount.tsx';
import { AddOutside } from './AddOutside.tsx';
import { Kinds } from './Kinds.tsx';
import { OneAccount } from './OneAccount.tsx';
import { useAccounts } from './useAccounts.ts';
import { failedWords, goingWords } from './words.ts';

type At = { on: 'list' } | { on: 'add'; outside: boolean } | { on: 'one'; id: string };
/** What was done last, until something else is done. */
type Last = Pick<Telling, 'words' | 'wrong'> | undefined;

const toTelling = (words?: string, wrong?: boolean): Telling | undefined => (words ? { words, wrong } : undefined);
const nameOf = (list: Accounts | undefined, id: string) => list?.accounts.find((a) => a.id === id)?.name ?? '';

export function AccountsPage() {
  const known = useAccounts();
  const { list, lost, deed } = known;
  const [at, setAt] = useState<At>({ on: 'list' });
  const [last, setLast] = useState<Last>();
  /** what was pressed stands at once, before the site has answered */
  const [pressed, setPressed] = useState<string>();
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
  // A switch that waited has come about while they look on.
  const waited = useRef<string>(undefined);
  useEffect(() => {
    const was = waited.current;
    waited.current = list?.waiting?.to;
    if (was && !list?.waiting && list?.accounts.some((a) => a.inUse && a.id === was)) setLast({ words: `Switched to ${nameOf(list, was)}.` });
  }, [list]);

  const failed = (e: Error) => setLast({ words: e.message, wrong: true });
  const use = async (id: string) => {
    setLast(undefined);
    setPressed(id);
    await deed('account-use', { id }).then((next) => { if (!next.waiting && !next.failed) setLast({ words: `Switched to ${nameOf(next, id)}.` }); }, failed);
    setPressed(undefined);
  };
  const stay = () => { deed('account-stay', {}).then(() => setLast({ words: 'Cancelled.' }), failed); };

  const going: Waiting | undefined = list?.waiting ?? (pressed ? { to: pressed, step: 'saving', makers: 0, programs: 0 } : undefined);
  const telling: Telling | undefined = lost && list ? { words: lost, wrong: true }
    : going ? toTelling(goingWords(going))
      : last ?? toTelling(list && failedWords(list), true) ?? toTelling(list?.accounts.length === 1 ? 'Add a second account to switch to when this one is full.' : undefined);
  const toList = () => go({ on: 'list' });
  const back = { words: 'Accounts', onBack: toList };
  const added = (name: string) => { toList(); setLast({ words: `${name} added.` }); };
  const kinds = <Kinds outside={at.on === 'add' && at.outside} onChoose={(outside) => setAt({ on: 'add', outside })} />;
  const one = at.on === 'one' ? list?.accounts.find((a) => a.id === at.id) : undefined;

  return (
    <div className="settings-holds" ref={page} onKeyDown={(e) => { if (e.key === 'Escape' && at.on !== 'list') { e.preventDefault(); e.stopPropagation(); toList(); } }}>
      {at.on === 'add' ? (at.outside ? <AddOutside known={known} back={back} kinds={kinds} onAdded={added} /> : <AddAccount known={known} back={back} kinds={kinds} onAdded={added} />)
        : one ? <OneAccount key={one.id} account={one} known={known} back={back} onGone={(words) => { cameFrom.current = 'add'; toList(); setLast({ words }); }} />
          : (
            <SettingsPage title="Accounts" telling={telling} side={<Act sign="plus" signSize={19} title="Add account" data-from="add" disabled={!list} onClick={() => go({ on: 'add', outside: false }, 'add')} />}>
              {list ? <ul className="accounts settings-well" aria-label="Accounts">{list.accounts.map((a) => (
                <AccountRow key={a.id} account={a} going={going} onUse={() => void use(a.id)} onCancel={stay} onOpen={(from) => go({ on: 'one', id: a.id }, from)} />
              ))}</ul> : <p className="accounts-none" role="status">{lost ?? 'Loading…'}</p>}
            </SettingsPage>
          )}
    </div>
  );
}
