/** Above the words: the pictures that go with them, small, in one line that scrolls sideways, each with its way off. */
import { useEffect, useState } from 'react';
import { Key } from '../console/Key.tsx';
import { Icon } from '../deck/icons.tsx';
import { getPicture } from './store.ts';
import type { Pictures } from './usePictures.ts';

function One({ id, n, keys, onOff, onLost }: { id: string; n: number; keys?: boolean; onOff: () => void; onLost: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let made = '';
    let here = true;
    void getPicture(id).then((p) => {
      if (!here) return;
      if (!p) return onLost();
      made = URL.createObjectURL(new Blob([p.bytes], { type: p.type }));
      setUrl(made);
    });
    return () => { here = false; if (made) URL.revokeObjectURL(made); };
  }, [id]);
  const told = { 'aria-label': `Take picture ${n} off`, title: 'Take it off', onPointerDown: (e: React.PointerEvent) => e.preventDefault(), onClick: onOff };
  return (
    <li>
      {url && <img src={url} alt={`Picture ${n} that goes with your words`} />}
      {keys ? <Key {...told} sign="no" signSize={12} /> : <button {...told} type="button"><i><Icon name="no" size={14} /></i></button>}
    </li>
  );
}

export function PictureRow({ pics, keys }: { pics: Pictures; keys?: boolean }) {
  if (!pics.any && !pics.busy && !pics.wrong) return null;
  return (
    <div className="pics-with">
      {(pics.any || pics.busy) && (
        <ul className="pics" data-sideways aria-label="Pictures that go with your words">
          {pics.ids.map((id, i) => <One key={id} id={id} n={i + 1} keys={keys} onOff={() => pics.remove(id)} onLost={() => pics.remove(id, 'This browser has lost one of the pictures. Put it in again.')} />)}
          {pics.busy && <li className="coming" aria-label="A picture is being made ready" />}
        </ul>
      )}
      {pics.wrong && <p role="status">{pics.wrong}</p>}
    </div>
  );
}
