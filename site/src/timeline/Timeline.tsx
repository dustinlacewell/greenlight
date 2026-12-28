/** The whole film, true to length: sections, scenes, shots, and every hole in it. */
import { useRef, useState } from 'react';
import { listLength } from '../../shared/length.ts';
import type { Scene, Shot, State } from '../../shared/types.ts';
import { holes, place, roomOf, starts } from '../../shared/place.ts';
import { GRADES } from '../deck/Grades.tsx';
import { Icon } from '../deck/icons.tsx';
import { shotStanding } from '../desk/standing.ts';
import { frontOf } from '../film/front.ts';
import { counts } from '../film/standing.ts';
import type { Index } from '../film-index.ts';
import { go } from '../route.ts';
import type { Seenness } from '../seen.ts';
import type { Steering } from '../steering.ts';
import { length } from '../ui/format.ts';
import { Fit, FitTwo } from '../ui/Fit.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { pulled } from './drag.ts';

interface Drag { kind: 'move' | 'shot-length' | 'scene-length'; id: string; from: number; x: number }
/** `waits`: given at the desk, where the edge of a shot says one thing only: it waits for them. */
interface Props { film: State; index: Index; chosen: string; seen: Seenness; steering: Steering; waits?: ReadonlySet<string> }

const NONE: ReadonlySet<string> = new Set();
const share = (part: number, whole: number) => `${whole ? (part / whole) * 100 : 0}%`;
const live = (c: Scene) => c.shots.filter((s) => s.state !== 'dropped');
const room = (c: Scene) => roomOf(c.seconds, live(c));

export function Timeline({ film, index, chosen, seen, steering, waits }: Props) {
  const [drag, setDrag] = useState<Drag>();
  const moved = useRef(false);
  const body = useRef<HTMLDivElement>(null);
  const total = index.scenes.reduce((n, c) => n + room(c), 0) || 1;
  const perSecond = () => (body.current?.clientWidth ?? 1) / total;

  /** Where the dragged shot would start: moved by as far as the pointer went, as far as there is room. */
  const spot = (d: Drag) => {
    const scene = index.sceneOf(d.id)!;
    const from = starts(live(scene)).find((p) => p.shot.id === d.id)!.start;
    const spots = place(scene.seconds, live(scene), d.id, from + (d.x - d.from) / perSecond());
    return spots && { from, to: spots.find((p) => p.id === d.id)!.at, spots };
  };
  const start = (e: React.PointerEvent, kind: Drag['kind'], id: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    moved.current = false;
    setDrag({ kind, id, from: e.clientX, x: e.clientX });
  };
  const move = (e: React.PointerEvent) => {
    if (!drag || !film.editable) return;
    if (Math.abs(e.clientX - drag.from) > 4) moved.current = true;
    setDrag({ ...drag, x: e.clientX });
  };
  const drop = (e: React.PointerEvent) => {
    // A pulled edge lies inside its shot: the shot must not hear the same drop, or one pull is written twice.
    e.stopPropagation();
    if (!drag) return;
    setDrag(undefined);
    if (!moved.current) return void go(index.href(drag.id));
    const dx = drag.x - drag.from;
    if (drag.kind === 'move') {
      const to = spot(drag);
      if (!to) return steering.say('There is no free time for it in this scene.');
      if (to.to !== to.from) void steering.apply({ op: 'place', id: drag.id, at: to.to }, `It starts at ${length(to.to)} of the scene. Ctrl+Z takes it back.`);
    }
    if (drag.kind === 'shot-length') void steering.apply({ op: 'set', id: drag.id, seconds: pulled(index.shot(drag.id)!.seconds, dx, perSecond()) });
    if (drag.kind === 'scene-length')
      void steering.apply({ op: 'sceneLength', id: drag.id, seconds: pulled(index.scene(drag.id)!.seconds, dx, perSecond()) });
  };
  const handlers = { onPointerMove: move, onPointerUp: drop, onPointerCancel: () => setDrag(undefined) };
  const preview = (id: string, kind: Drag['kind'], seconds: number) =>
    drag?.id === id && drag.kind === kind && moved.current ? length(pulled(seconds, drag.x - drag.from, perSecond())) : '';
  const ticks = Array.from({ length: Math.floor(total / 300) + 1 }, (_, i) => i * 300);
  const classes = (id: string) => `${chosen === id ? ' chosen' : ''}${seen.isNew(id) ? ' fresh' : ''}`;

  /** The shots of a scene where they stand; a dragged one stands where it would land. */
  const lane = (scene: Scene) => {
    const to = drag?.kind === 'move' && moved.current && index.sceneOf(drag.id)?.id === scene.id ? spot(drag) : undefined;
    const shown = to ? to.spots.map((p) => ({ ...index.shot(p.id)!, at: p.at })) : live(scene);
    const at = (start: number, seconds: number) => ({ left: share(start, room(scene)), width: share(seconds, room(scene)) });
    const where = new Map(starts(shown).map((p) => [p.shot.id, p.start]));
    const told = (id: string) => (to && drag!.id === id ? length(where.get(id)!) : '');
    return (
      <div className="slots">
        {live(scene).map((s) => slot(s, at(where.get(s.id)!, s.seconds), told(s.id)))}
        {holes(scene.seconds, shown).map((h) => (
          <button key={h.start} className="hole" style={at(h.start, h.seconds)} title={`${scene.name}: ${length(h.seconds)} has no shot`}
            onClick={() => go(`/scene/${encodeURIComponent(scene.id)}`)}><span>{length(h.seconds)}</span></button>
        ))}
      </div>
    );
  };
  /** Their verdict on a shot, once nothing of it waits. */
  const worn = (shot: Shot) => {
    const is = shotStanding(shot, { waits: waits ?? NONE, making: NONE });
    return is.kind === 'mark' && <span className={`worn v-${is.grade}`}><Icon name={GRADES.find((g) => g[0] === is.grade)![2]} size={16} /></span>;
  };
  const slot = (shot: Shot, where: React.CSSProperties, moving: string) => (
    <div key={shot.id} data-shot={shot.id} className={`slot s-${shot.state}${counts(shot) ? '' : ' unmade'}${waits?.has(shot.id) ? ' is-waiting' : ''}${classes(shot.id)}${drag?.id === shot.id && moved.current ? ' lifted' : ''}`}
      style={where} title={`${[shot.name, listLength(shot, frontOf(film, shot))].filter(Boolean).join(' · ')} · ${counts(shot) ? shot.state : 'refused, not made'}`}
      onPointerDown={(e) => start(e, 'move', shot.id)} {...handlers}>
      {shot.best && counts(shot) && <Thumb media={frontOf(film, shot)} />}
      {worn(shot)}
      <span className="label"><Fit>{moving || preview(shot.id, 'shot-length', shot.seconds) || shot.name}</Fit></span>
      {film.editable && <span className="grip" title="Pull to change the length" onPointerDown={(e) => start(e, 'shot-length', shot.id)} {...handlers} />}
    </div>
  );

  return (
    <div className="timeline">
      <div className="ruler">{ticks.map((t) => <span key={t} style={{ left: share(t, total) }} className={t === total ? 'end' : ''}>{length(t)}</span>)}</div>
      <div className="tracks" ref={body}>
        {film.sections.map((section) => {
          const seconds = section.scenes.reduce((n, c) => n + room(c), 0);
          return (
            <div key={section.id} className="section" style={{ width: share(seconds, total) }}>
              <button className={`section-name${classes(section.id)}`} title={section.name} onClick={() => go(`/section/${encodeURIComponent(section.id)}`)}><Fit>{section.name}</Fit></button>
              <div className="scenes">
                {section.scenes.map((scene) => (
                  <div key={scene.id} data-scene={scene.id} className="scene" style={{ width: share(room(scene), seconds) }}>
                    <button className={`scene-name${classes(scene.id)}`} title={`${scene.name} · ${length(scene.seconds)}`}
                      onClick={() => go(`/scene/${encodeURIComponent(scene.id)}`)}><FitTwo>{preview(scene.id, 'scene-length', scene.seconds) || scene.name}</FitTwo></button>
                    {film.editable && <span className="grip" title="Pull to change the length of the scene"
                      onPointerDown={(e) => start(e, 'scene-length', scene.id)} {...handlers} />}
                    {lane(scene)}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
