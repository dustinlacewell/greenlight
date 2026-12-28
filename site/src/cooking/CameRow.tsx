import type { CameOut } from '../../shared/effort.ts';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { when } from '../ui/format.ts';
import { Thumb } from '../ui/Thumb.tsx';
import { JobName } from './JobName.tsx';
import { tookWords } from './words.ts';

/** One that came out: its picture where it made one, what it was for, how long it took, when. */
export const CameRow = ({ row, name }: { row: CameOut; name?: string }) => (
  <li className={row.face ? 'card-row' : 'card-row is-bare'}>
    {row.face && <OpenLink thing={fileThing(row.face.path)} title="Open it"><Thumb path={row.face.path} v={row.face.mtime} width={240} /></OpenLink>}
    <JobName effort={row.effort} name={name} job={row.name} />
    <span className="card-when"><time>{when(row.ts)}</time><small>{tookWords(row)}{row.broke && ', broke off'}</small></span>
  </li>
);
