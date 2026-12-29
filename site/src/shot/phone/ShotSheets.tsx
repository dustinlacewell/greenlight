/** What one does with a shot now and then, each in a sheet from the foot: more, change it, move it. */
import { useState } from 'react';
import type { Shot, State } from '../../../shared/types.ts';
import { readyLengths } from '../../film/phone/ready.ts';
import type { Index } from '../../film-index.ts';
import type { Steering } from '../../steering.ts';
import { SceneTime } from '../../timeline/SceneTime.tsx';
import { length } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { NextUpButton } from '../NextUpButton.tsx';
import { versions } from './versions.ts';
import { Tries } from './Tries.tsx';

export type Open = '' | 'more' | 'change' | 'move' | 'tries';
interface Props {
  open: Open; setOpen: (o: Open) => void; film: State; index: Index; shot: Shot; steering: Steering
  chosen?: string; onChoose: (path: string) => void
}

function Change({ shot, index, steering, close }: { shot: Shot; index: Index; steering: Steering; close: () => void }) {
  const [v, setV] = useState({ name: shot.name, seconds: shot.seconds, line: shot.line });
  const scene = index.sceneOf(shot.id)!;
  const order = scene.shots.findIndex((s) => s.id === shot.id);
  const lengths = [...new Set([shot.seconds, ...readyLengths(0)])].filter((n) => n > 0).sort((a, b) => a - b);
  const move = (to: number) => void steering.apply({ op: 'move', id: shot.id, scene: scene.id, index: to });
  const dropped = shot.state === 'dropped';
  return (
    <>
      <label>Name<input maxLength={80} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
      <p className="label">Length</p>
      <div className="chips">
        {lengths.map((n) => <button key={n} aria-pressed={v.seconds === n} onClick={() => setV({ ...v, seconds: n })}>{length(n)}</button>)}
      </div>
      <label>One line<textarea rows={3} maxLength={400} value={v.line} onChange={(e) => setV({ ...v, line: e.target.value })} /></label>
      <button className="deed" disabled={!v.name.trim()} onClick={async () => { if (await steering.apply({ op: 'set', id: shot.id, ...v })) close(); }}>Save</button>
      <div className="pair">
        <button disabled={order === 0} onClick={() => move(order - 1)}>Earlier</button>
        <button disabled={order === scene.shots.length - 1} onClick={() => move(order + 1)}>Later</button>
      </div>
      {!dropped && <SceneTime key={shot.id} scene={scene} chosen={shot.id} steering={steering} />}
      <button className="quiet" onClick={() => void steering.apply({ op: 'set', id: shot.id, state: dropped ? 'planned' : 'dropped' },
        dropped ? 'Taken back up.' : 'Dropped. Nothing is deleted.')}>{dropped ? 'Take it up again' : 'Drop the shot'}</button>
    </>
  );
}

export function ShotSheets({ open, setOpen, film, index, shot, steering, chosen, onChoose }: Props) {
  const close = () => setOpen('');
  if (!open) return null;
  if (open === 'tries') {
    const tries = versions(shot).rest;
    return (
      <Sheet title={`${tries.length} more, newest first`} onClose={close}>
        <Tries media={tries} chosen={chosen} onChoose={(path) => { close(); onChoose(path); }} />
      </Sheet>
    );
  }
  if (open === 'change') return <Sheet title="Change it" onClose={close}><Change shot={shot} index={index} steering={steering} close={close} /></Sheet>;
  const here = index.sceneOf(shot.id)!;
  if (open === 'move') {
    return (
      <Sheet title="Move to another scene" onClose={close}>
        {film.sections.filter((s) => s.scenes.some((c) => c.id !== here.id)).map((section) => (
          <div key={section.id} className="group">
            <p className="label">{section.name}</p>
            {section.scenes.filter((c) => c.id !== here.id).map((c) => (
              <button key={c.id} className="row-btn" onClick={async () => {
                if (await steering.apply({ op: 'move', id: shot.id, scene: c.id, index: 999 }, `${shot.name} is now in ${c.name}.`)) close();
              }}><span>{c.name}</span><small>{length(c.seconds)}</small></button>
            ))}
          </div>
        ))}
      </Sheet>
    );
  }
  // Only a choice that still waits is offered: after the card is sent there is nothing to choose.
  const offer = film.waiting.some((w) => w.type === 'choice' && w.thing === shot.id) ? film.choices.find((c) => c.thing === shot.id) : undefined;
  return (
    <Sheet title={shot.name} onClose={close}>
      {offer && <Link className="row-btn" to={`/choose/${encodeURIComponent(shot.id)}`}>{offer.options.length} to choose from</Link>}
      <NextUpButton id={shot.id} film={film} steering={steering} />
      {film.editable && <button className="row-btn" onClick={() => setOpen('change')}>Change it</button>}
      {film.editable && shot.state !== 'dropped' && <button className="row-btn" onClick={() => setOpen('move')}>Move to another scene</button>}
      <Link className="row-btn" to={`/words/showed?to=${shot.id}`}>Show us something for it</Link>
    </Sheet>
  );
}
