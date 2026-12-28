/**
 * The whole film across the screen, every scene true to length, with a white frame round what is in sight below. The
 * frame and the list are one movement: the list scrolls and the frame follows; the frame is dragged and the list
 * follows. Both are moved by hand, past React, so that nothing stutters.
 */
import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { madeSeconds } from '../../../shared/length.ts';
import type { Scene, State } from '../../../shared/types.ts';
import { thumbUrl } from '../../api.ts';
import { sceneFront } from '../front.ts';
import { begun, scrollFor, starts, timeAt, type Row } from './scale.ts';

interface Props { film: State; scenes: Scene[]; list: RefObject<HTMLDivElement | null> }

export function FilmBar({ film, scenes, list }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const grab = useRef(0);
  const placed = starts(scenes);
  const total = scenes.reduce((n, c) => n + c.seconds, 0) || 1;

  const rows = (): Row[] => [...list.current!.querySelectorAll<HTMLElement>('[data-row]')]
    .map((el, i) => ({ top: el.offsetTop, height: el.offsetHeight, start: placed[i].start, seconds: placed[i].scene.seconds }));
  const inSight = () => {
    const l = list.current!;
    const r = rows();
    return [timeAt(r, l.scrollTop), timeAt(r, l.scrollTop + l.clientHeight)];
  };
  const follow = () => {
    if (!list.current || !frame.current) return;
    const [a, b] = inSight();
    frame.current.style.left = `calc(${(a / total) * 100}% - 3px)`;
    frame.current.style.width = `calc(${((b - a) / total) * 100}% + 6px)`;
  };

  useEffect(() => {
    const l = list.current!;
    // A band that opens changes where everything below it stands.
    const watch = new ResizeObserver(follow);
    watch.observe(l);
    for (const el of l.children) watch.observe(el);
    l.addEventListener('scroll', follow, { passive: true });
    follow();
    return () => { watch.disconnect(); l.removeEventListener('scroll', follow); };
  }, [scenes]);

  const under = (e: PointerEvent) => {
    const box = bar.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * total;
  };
  const travel = (e: PointerEvent) => {
    const l = list.current!;
    l.scrollTop = scrollFor(rows(), l.clientHeight, l.scrollHeight - l.clientHeight, under(e) - grab.current);
    follow();
  };
  return (
    <div className="filmbar" ref={bar} aria-hidden="true"
      onPointerDown={(e) => {
        const [a, b] = inSight();
        const at = under(e);
        // Taken by the frame, it keeps its place under the finger; taken elsewhere, it comes to the finger.
        grab.current = at >= a && at <= b ? at - (a + b) / 2 : 0;
        e.currentTarget.setPointerCapture(e.pointerId);
        travel(e);
      }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) travel(e); }}>
      <div className="reel-strip">
        {placed.map(({ scene, start }) => {
          const front = begun(scene) ? sceneFront(film, scene) : undefined;
          return (
          <span key={scene.id} style={{ left: `${(start / total) * 100}%`, width: `calc(${(scene.seconds / total) * 100}% - 2px)` }}>
            {front && <img src={thumbUrl(front.path, front.mtime, 780)} alt="" draggable={false} style={{ width: `${Math.min(1, madeSeconds([scene]) / scene.seconds) * 100}%` }} />}
          </span>
          );
        })}
        <div className="reel-sight" ref={frame} />
      </div>
    </div>
  );
}
