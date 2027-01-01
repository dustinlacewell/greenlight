/** What every peer may read: a switch for each department and each shelf of the stock, and below it the files that would go and those held back, each to be opened. Nothing leaves before `Share these`. */
import { useEffect, useRef, useState } from 'react';
import type { Choice, Option } from '../../../shared/peers.ts';
import { Act } from '../../console/Act.tsx';
import { Icon } from '../../deck/icons.tsx';
import { countOf } from '../../ui/format.ts';
import { SettingsPage, type Back, type Telling } from '../SettingsPage.tsx';
import { FileRows } from './FileRows.tsx';
import { OneFile } from './OneFile.tsx';
import type { Known } from './usePeers.ts';
import { groupsOf, optionName, same, sizeOf } from './words.ts';

export function SharePage({ known: { now, ask }, back, onShared }: { known: Known; back: Back; onShared: () => void }) {
  const [choice, setChoice] = useState<Choice>();
  /** what is switched on now; the list below follows as soon as it was looked through */
  const [share, setShare] = useState<string[]>();
  const [telling, setTelling] = useState<Telling>();
  const [opened, setOpened] = useState<string>();
  const [saving, setSaving] = useState(false);
  const asked = useRef(0);
  const look = (wanted?: string[]) => {
    const mine = ++asked.current;
    setTelling(undefined);
    ask('choice', { share: wanted }).then((next) => { if (mine === asked.current) { setChoice(next); setShare(next.share); } }, (e: Error) => { if (mine === asked.current) setTelling({ words: e.message, wrong: true }); });
  };
  useEffect(() => look(), []);
  const toggle = (path: string) => { const next = share!.includes(path) ? share!.filter((one) => one !== path) : [...share!, path]; setShare(next); look(next); };

  if (opened) return <OneFile path={opened} ask={ask} back={{ words: 'What you share', onBack: () => setOpened(undefined) }} />;
  if (!choice || !share) return <SettingsPage title="What you share" back={back} telling={telling}><p className="accounts-none" role="status">{telling ? '' : 'Looking through your files…'}</p></SettingsPage>;

  const looked = same(choice.share, share);
  const before = now?.share.on ?? [];
  const send = () => {
    setSaving(true);
    ask('share', { share }).then(onShared, (e: Error) => { setTelling({ words: e.message, wrong: true }); setSaving(false); });
  };
  const list = (title: string, kind: Option['kind']) => {
    const options = choice.options.filter((option) => option.kind === kind);
    return !!options.length && (
      <section className="peers-part" aria-label={title}>
        <h4>{title}</h4>
        <ul className="peers-options settings-well">
          {options.map((option) => (
            <li key={option.path}><button type="button" role="switch" aria-checked={share.includes(option.path)} onClick={() => toggle(option.path)}>
              <span className="peers-tick">{share.includes(option.path) && <Icon name="check" size={13} />}</span><b>{optionName(option)}</b><span>{countOf(option.files, 'file')}</span></button></li>
          ))}
        </ul>
      </section>
    );
  };
  const words = !looked ? 'Looking through your files…'
    : `${choice.goes.length ? countOf(choice.goes.length, 'file') : 'Nothing'} would go${choice.held.length ? `, ${choice.held.length} held back` : ''}. ${same(before, share) ? 'This is what you share now.' : 'Nothing has changed yet.'}`;
  return (
    <SettingsPage title="What you share" back={back} telling={telling ?? { words }}
      end={<Act filled="strong" disabled={!looked || saving || same(before, share)} busy={saving} onClick={send}>{share.length || !before.length ? 'Share these' : 'Share nothing'}</Act>}>
      <p className="peers-head">Every peer can read what is switched on, also pages you add there later.</p>
      {list('Departments', 'department')}
      {list('Stock', 'stock')}
      {!!choice.goes.length && (
        <section className={`peers-part${looked ? '' : ' is-old'}`} aria-label="What would go">
          <h4>What would go</h4>
          <p>Texts are searched for the names of your film. Pictures, sounds and films are not: look at them yourself.</p>
          {groupsOf(choice).map(({ name, files }) => <FileRows key={name} title={name} files={files.map(({ path, size }) => ({ path, says: sizeOf(size) }))} onOpen={setOpened} />)}
        </section>
      )}
      {!!choice.held.length && (
        <section className={`peers-part${looked ? '' : ' is-old'}`} aria-label="Held back">
          <h4>Held back</h4>
          <FileRows title="These stay with you" files={choice.held.map(({ path, why }) => ({ path, why }))} onOpen={setOpened} />
        </section>
      )}
    </SettingsPage>
  );
}
