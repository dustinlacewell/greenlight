/** One of our own files, read before it goes. */
import { useEffect, useState } from 'react';
import type { Read } from '../../../shared/peers.ts';
import { fileUrl } from '../../api.ts';
import { base } from '../../ui/format.ts';
import { SettingsPage, type Back } from '../SettingsPage.tsx';
import type { Known } from './usePeers.ts';

export function OneFile({ path, ask, back }: { path: string; ask: Known['ask']; back: Back }) {
  const [read, setRead] = useState<Read>();
  const [wrong, setWrong] = useState<string>();
  useEffect(() => { ask('read', { path }).then(setRead, (e: Error) => setWrong(e.message)); }, [ask, path]);
  return (
    <SettingsPage title={base(path)} back={back} telling={{ words: wrong ?? path, wrong: !!wrong }}>
      {read && ('text' in read ? <pre className="peers-text settings-well">{read.text}</pre>
        : 'picture' in read ? <img className="peers-picture" src={fileUrl(read.picture)} alt={base(path)} />
          : <p className="accounts-none">This file cannot be shown here. Open it on the computer Greenlight runs on.</p>)}
    </SettingsPage>
  );
}
