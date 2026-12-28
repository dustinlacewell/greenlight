/** The file itself, marked in this computer's own file browser. A visitor from elsewhere sees no button: the window would open at home. */
import { useState } from 'react';
import { atHome } from '../../shared/home.ts';
import { post } from '../api.ts';
import { Icon } from '../deck/icons.tsx';
import { browserName } from './browser-name.ts';

export function ToFolder({ file }: { file: string }) {
  const [lost, setLost] = useState(false);
  if (!atHome(location.hostname)) return null;
  const show = () => { setLost(false); post('folder', { file }).catch(() => setLost(true)); };
  return (
    <button type="button" className="to-folder" title="Show this file in its folder on this computer" onClick={show}>
      <Icon name="folder" size={18} />{lost ? 'It could not be shown' : `Show in ${browserName(navigator.platform)}`}
    </button>
  );
}
