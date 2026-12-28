/** What stands around every opened thing: its name, where it belongs, what acts on it, and the way back. */
import type { ReactNode } from 'react';
import { Icon } from '../deck/icons.tsx';
import { close } from './open.ts';

export function Frame({ name, place, acts, children }: { name: ReactNode; place?: ReactNode; acts?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="opened-head">
        <h2>{name}</h2>
        {place && <span>{place}</span>}
        <div className="opened-acts">
          {acts}
          <button className="opened-close" onClick={close} title="Back to where you were (Esc)"><Icon name="no" size={18} />Close</button>
        </div>
      </header>
      <div className="opened-body">{children}</div>
    </>
  );
}
