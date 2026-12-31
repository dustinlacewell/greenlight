/** What it made that was loved, small. A press opens the piece. */
import type { Shot } from '../../../shared/effort.ts';
import { useRow } from '../../things/along.ts';
import { nameOfFile } from '../../things/file-facts.ts';
import { useHere } from '../../things/here.tsx';
import { OpenLink } from '../../things/OpenLink.tsx';
import { fileThing } from '../../things/thing.ts';
import { Thumb } from '../../ui/Thumb.tsx';

export function Loved({ shots }: { shots: Shot[] }) {
  const { index } = useHere();
  useRow(shots.map((s) => s.path));
  if (!shots.length) return null;
  return (
    <section className="pf-loved">
      <h2>Loved</h2>
      <ul>{shots.map((s) => {
        const name = nameOfFile(s.path, index);
        return <li key={s.path}><OpenLink thing={fileThing(s.path)} title={name} aria-label={name}><Thumb path={s.path} v={s.mtime} width={240} bare /></OpenLink></li>;
      })}</ul>
    </section>
  );
}
