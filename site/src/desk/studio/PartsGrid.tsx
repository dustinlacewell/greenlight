/** Every part that can be used again, with a full dot when a scene's program calls on it. */
import type { ShelfPart } from '../../../server/read/studio-shapes.ts';
import { go } from '../../route.ts';
import { ownedAt } from './address.ts';
import { Face } from './Face.tsx';

/** A part has a card of its own in this page. */
export const openPart = (id: string) => go(ownedAt(id));

export function PartsGrid({ parts, lit, onLight }: { parts: ShelfPart[]; lit?: string; onLight: (id?: string) => void }) {
  return (
    <section className="own-parts">
      <header>
        <h2>Ready to use again</h2>
        <p className="own-key"><span><i className="own-dot on" />used</span><span><i className="own-dot" />not used yet</span></p>
      </header>
      <ul>
        {parts.map((p) => (
          <li key={p.id}>
            <button type="button" className={`own-part${p.scenes.length ? '' : ' unused'}${lit === p.id ? ' lit' : ''}`} onClick={() => openPart(p.id)}
              onPointerEnter={() => onLight(p.id)} onPointerLeave={() => onLight()} onFocus={() => onLight(p.id)} onBlur={() => onLight()}>
              <span className={`own-face${p.proof ? '' : ' none'}`}>{p.proof && <Face path={p.proof} v={p.mtime} width={360} />}</span>
              <b><i className={`own-dot${p.scenes.length ? ' on' : ''}`} aria-hidden="true" />{p.name}</b>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
