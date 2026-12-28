/** A new shot by taps: a ready length, and a ready name that may be changed. No keyboard unless a field is touched. */
import { useState } from 'react';
import type { Scene } from '../../../shared/types.ts';
import type { Steering } from '../../steering.ts';
import { length } from '../../ui/format.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import { readyLengths, readyName } from './ready.ts';

interface Props { scene: Scene; taken: string[]; empty: number; steering: Steering; onClose: () => void }

export function AddShot({ scene, taken, empty, steering, onClose }: Props) {
  const [name, setName] = useState(() => readyName(scene, taken));
  const [seconds, setSeconds] = useState(() => (empty > 0 ? Math.min(30, empty) : 30));
  const [line, setLine] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    if (await steering.apply({ op: 'add', scene: scene.id, name: name.trim(), seconds, line }, `Added: ${name.trim()}.`)) onClose();
    setBusy(false);
  };
  return (
    <Sheet title="Add a shot" onClose={onClose}>
      <p className="label">How long?</p>
      <div className="chips">
        {readyLengths(empty).map((n) => <button key={n} aria-pressed={seconds === n} onClick={() => setSeconds(n)}>{length(n)}</button>)}
      </div>
      <label>Name<input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>What is it? Not needed.<textarea rows={2} maxLength={400} value={line} onChange={(e) => setLine(e.target.value)} /></label>
      <button className="deed" disabled={busy || !name.trim()} onClick={() => void add()}>Add it, {length(seconds)}</button>
    </Sheet>
  );
}
