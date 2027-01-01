/** Files under one head, folded until somebody wants to see them; each can be opened. */
import { Act } from '../../console/Act.tsx';
import { useState } from 'react';
import { Icon } from '../../deck/icons.tsx';
import { countOf } from '../../ui/format.ts';

/** so many rows at a time */
const STEP = 100;
interface Props { title: string; files: { path: string; says?: string; why?: string }[]; onOpen: (path: string) => void }

export function FileRows({ title, files, onOpen }: Props) {
  const [open, setOpen] = useState(false);
  const [most, setMost] = useState(STEP);
  return (
    <div className="peers-files settings-well">
      <button type="button" className="peers-fold" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? 'pick' : 'onward'} size={15} /><b>{title}</b><span>{countOf(files.length, 'file')}</span></button>
      {open && <ul>
        {files.slice(0, most).map(({ path, says, why }) => (
          <li key={path}><button type="button" onClick={() => onOpen(path)}><span className="peers-path">{path}</span>{says && <span>{says}</span>}{why && <span className="peers-why">{why}</span>}</button></li>
        ))}
      </ul>}
      {open && files.length > most && <Act filled onClick={() => setMost(most + STEP)}>Show more</Act>}
    </div>
  );
}
