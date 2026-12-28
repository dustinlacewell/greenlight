/** The film's scenes in order, each with what it has so far: a brick for each part that serves there. */
import type { Shelf } from '../../../server/read/studio-shapes.ts';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { Face } from './Face.tsx';
import { openPart } from './PartsGrid.tsx';

export function SceneStacks({ shelf, lit, onLight }: { shelf: Shelf; lit?: string; onLight: (id?: string) => void }) {
  return (
    <section className="own-scenes">
      <h2>What each scene has so far</h2>
      <ol>
        {shelf.scenes.map((scene) => (
          <li key={scene.id}>
            <div className="own-stack">
              {shelf.parts.filter((p) => p.scenes.includes(scene.id)).map((p) => (
                <button type="button" key={p.id} className={`own-brick${lit === p.id ? ' lit' : ''}`} title={p.name} aria-label={`${scene.name}: ${p.name}`}
                  onClick={() => openPart(p.id)} onPointerEnter={() => onLight(p.id)} onPointerLeave={() => onLight()}>
                  {p.proof && <Face path={p.proof} v={p.mtime} width={160} />}
                </button>
              ))}
              {shelf.loved.filter((l) => l.scene === scene.id && l.state !== 'kept').map((l) => (
                <button type="button" key={l.name} className="own-brick open" title={`${l.name}: ${l.state}`} aria-label={`${scene.name}: ${l.name}`}
                  onClick={() => open(fileThing(l.file, { name: l.name }))}>
                  <Face path={l.face.path} v={l.face.mtime} width={160} />
                </button>
              ))}
            </div>
            <p>{scene.name}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
