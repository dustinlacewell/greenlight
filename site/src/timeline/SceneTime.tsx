/**
 * One scene's time as a bar a thumb can use: on a phone, where the film's timeline is not shown. A shot is dragged
 * into the free time of the scene; the others stay. "Take back" puts it where it was.
 */
import { useRef, useState } from 'react';
import { holes, place, roomOf, starts, type Spot } from '../../shared/place.ts';
import type { Scene } from '../../shared/types.ts';
import { go } from '../route.ts';
import type { Steering } from '../steering.ts';
import { Fit } from '../ui/Fit.tsx';
import { length } from '../ui/format.ts';

interface Drag { id: string; from: number; x: number; moved: boolean }

export function SceneTime({ scene, chosen, steering }: { scene: Scene; chosen?: string; steering: Steering }) {
  const [drag, setDrag] = useState<Drag>();
  const [back, setBack] = useState<Spot[]>();
  const bar = useRef<HTMLDivElement>(null);
  const shots = scene.shots.filter((s) => s.state !== 'dropped' && s.seconds > 0);
  const free = scene.seconds - shots.reduce((n, s) => n + s.seconds, 0);
  if (shots.length === 0) return null;
  const room = roomOf(scene.seconds, shots);
  const now = starts(shots);

  const spots = (d: Drag) => {
    const from = now.find((p) => p.shot.id === d.id)!.start;
    return place(scene.seconds, shots, d.id, from + ((d.x - d.from) / bar.current!.clientWidth) * room);
  };
  const to = drag?.moved ? spots(drag) : undefined;
  const where = new Map(to ? to.map((p) => [p.id, p.at]) : now.map((p) => [p.shot.id, p.start]));
  const shown = [...shots].sort((a, b) => where.get(a.id)! - where.get(b.id)!).map((s) => ({ ...s, at: where.get(s.id)! }));
  const at = (start: number, seconds: number) => ({ left: `${(start / room) * 100}%`, width: `${(seconds / room) * 100}%` });
  const told = shots.find((s) => s.id === (drag?.id ?? chosen)) ?? shots[0];

  const drop = async () => {
    if (!drag) return;
    setDrag(undefined);
    if (!drag.moved) return void (drag.id !== chosen && go(`/shot/${encodeURIComponent(drag.id)}`));
    const next = spots(drag);
    if (!next) return steering.say('There is no free time for it in this scene.');
    const start = next.find((p) => p.id === drag.id)!.at;
    if (start === now.find((p) => p.shot.id === drag.id)!.start) return;
    const before = scene.shots.map((s) => ({ id: s.id, at: s.at ?? null }));
    if (await steering.apply({ op: 'place', id: drag.id, at: start }, `It starts at ${length(start)} of the scene.`)) setBack(before);
  };
  return (
    <section className="scenetime">
      <p className="of">Where it stands in {scene.name}, {length(scene.seconds)}.{free > 0 ? ' Drag it into the free time.' : ' No free time.'}</p>
      <div className="lane" ref={bar}>
        {holes(scene.seconds, shown).map((h) => <i key={h.start} style={at(h.start, h.seconds)}>{length(h.seconds)}</i>)}
        {shots.map((s) => (
          <button key={s.id} title={s.name} aria-label={s.name} style={at(where.get(s.id)!, s.seconds)}
            className={`${s.id === chosen ? 'mine' : ''}${drag?.id === s.id && drag.moved ? ' lifted' : ''}`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag({ id: s.id, from: e.clientX, x: e.clientX, moved: false });
            }}
            onPointerMove={(e) => { if (drag) setDrag({ ...drag, x: e.clientX, moved: drag.moved || Math.abs(e.clientX - drag.from) > 6 }); }}
            onPointerUp={() => void drop()} onPointerCancel={() => setDrag(undefined)}>
            <Fit>{s.name}</Fit>
          </button>
        ))}
      </div>
      <p className="when">
        <span>{told.name}: {length(where.get(told.id)!)} to {length(where.get(told.id)! + told.seconds)}</span>
        {back && (
          <button onClick={() => { void steering.apply({ op: 'layout', scene: scene.id, shots: back }, 'Taken back.'); setBack(undefined); }}>
            Take back
          </button>
        )}
      </p>
    </section>
  );
}
