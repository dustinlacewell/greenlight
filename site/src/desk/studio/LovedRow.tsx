/** What they loved, the newest word first, and under each whether the crew has kept it. */
import type { Loved } from '../../../server/read/studio-shapes.ts';
import { HeartOn } from '../../heart/Heart.tsx';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { Face } from './Face.tsx';

export function LovedRow({ loved }: { loved: Loved[] }) {
  return (
    <section className="own-loved">
      <h2>You loved it</h2>
      <ul>
        {loved.map((l) => (
          <li key={l.name}>
            <HeartOn file={l.file} name={l.name}>
            <button type="button" className={`own-love${l.state === 'kept' ? '' : ' open'}`} onClick={() => open(fileThing(l.file, { name: l.name }))}>
              <span className="own-face"><Face path={l.face.path} v={l.face.mtime} width={360} /></span>
              <b title={l.name}>{l.name}</b>
              <small>{l.state}</small>
            </button>
            </HeartOn>
          </li>
        ))}
      </ul>
    </section>
  );
}
