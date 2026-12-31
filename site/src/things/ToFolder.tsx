/** The file itself, marked in this computer's own file browser. A visitor from elsewhere sees no button: the window would open at home. */
import { useState } from 'react';
import { atHome } from '../../shared/home.ts';
import { post } from '../api.ts';
import { Icon } from '../deck/icons.tsx';
import { kindOfPath } from '../shot/kind.ts';
import { browserName } from './browser-name.ts';

const LOST = 'It could not be shown';

/** The deed alone, for a page with a key of its own. `there`: it can be done from here. */
export function useFolder(file: string) {
  const [lost, setLost] = useState(false);
  const show = () => { setLost(false); post('folder', { file }).catch(() => setLost(true)); };
  return { lost, show, there: atHome(location.hostname) && kindOfPath(file) === 'video', name: `Show in ${browserName(navigator.platform)}` };
}

export function ToFolder({ file }: { file: string }) {
  const { lost, show, name } = useFolder(file);
  if (!atHome(location.hostname)) return null;
  return (
    <button type="button" className="to-folder" data-lost={lost || undefined} title="Show this file in its folder on this computer" onClick={show}>
      <Icon name="folder" size={18} /><span>{lost ? LOST : name}</span>
    </button>
  );
}

/** The same as a small round beside the heart of a film. A picture or a sound has none. */
export function FolderRound({ file }: { file: string }) {
  const { lost, show, name } = useFolder(file);
  if (!atHome(location.hostname) || kindOfPath(file) !== 'video') return null;
  return (
    <button type="button" className="folder-round" data-lost={lost || undefined} title={lost ? LOST : name} aria-label={lost ? LOST : name} onClick={show}>
      <span><Icon name="folder" size={18} /></span>
    </button>
  );
}
