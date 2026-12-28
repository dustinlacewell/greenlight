/** Going closer to a picture one draws on: the wheel, two fingers, or a button. The spot meant stays where it was. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { drift, nearer, partOf, pinched, turnOf } from '../../shared/look.ts';

type Spot = readonly [x: number, y: number];
/** `part` of the picture is to lie at `place` on the screen. */
interface View { zoom: number; part?: Spot; place?: Spot }
interface Pinch { zoom: number; apart: number; part: Spot }

export interface Look {
  room: RefObject<HTMLDivElement | null>;
  zoom: number;
  /** two fingers are on it: they move the picture, and none of them draws */
  two: () => boolean;
  /** about the middle of the room */
  by: (times: number) => void;
  touch: Pick<React.DOMAttributes<HTMLElement>, 'onPointerDownCapture' | 'onPointerMoveCapture' | 'onPointerUpCapture' | 'onPointerCancelCapture'>;
}

/** `on`: this picture can be looked at more closely. */
export function useLook(on: boolean): Look {
  const room = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ zoom: 1 });
  const zoom = useRef(1);
  const fingers = useRef(new Map<number, Spot>());
  const pinch = useRef<Pinch>(undefined);
  /** until the last finger is off, none draws */
  const two = useRef(false);

  const box = () => room.current!.firstElementChild!.getBoundingClientRect();
  const partAt = ([x, y]: Spot): Spot => { const b = box(); return [partOf(b.left, b.width, x), partOf(b.top, b.height, y)]; };
  const set = (next: number, part: Spot, place: Spot) => { zoom.current = next; setView({ zoom: next, part, place }); };

  // The picture has its new size: now the room is scrolled so that the spot lies where it is meant to.
  useLayoutEffect(() => {
    const el = room.current;
    if (!el || !view.part || !view.place) return;
    const b = box();
    el.scrollLeft += drift(b.left, b.width, view.part[0], view.place[0]);
    el.scrollTop += drift(b.top, b.height, view.part[1], view.place[1]);
  }, [view]);

  useEffect(() => {
    const el = room.current;
    if (!on || !el) return;
    const wheel = (e: WheelEvent) => {
      // Sideways, and with Shift, it moves the picture as everywhere.
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      const at: Spot = [e.clientX, e.clientY];
      set(nearer(zoom.current, turnOf(e.deltaY, e.deltaMode === 1)), partAt(at), at);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [on]);

  const pair = (): { apart: number; middle: Spot } | undefined => {
    const [a, b] = [...fingers.current.values()];
    return b && { apart: Math.hypot(a[0] - b[0], a[1] - b[1]), middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  };
  const down = (e: React.PointerEvent) => {
    if (!on || e.pointerType !== 'touch') return;
    if (e.isPrimary) { fingers.current.clear(); two.current = false; }
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const now = pair();
    if (!now) return;
    two.current = true;
    pinch.current = { zoom: zoom.current, apart: now.apart, part: partAt(now.middle) };
  };
  const move = (e: React.PointerEvent) => {
    if (!fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const now = pair();
    if (now && pinch.current) set(pinched(pinch.current.zoom, pinch.current.apart, now.apart), pinch.current.part, now.middle);
  };
  const up = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId);
    pinch.current = undefined;
  };
  return {
    room, zoom: view.zoom, two: () => two.current,
    by: (times) => {
      const b = room.current!.getBoundingClientRect();
      const middle: Spot = [b.left + b.width / 2, b.top + b.height / 2];
      set(nearer(zoom.current, times), partAt(middle), middle);
    },
    touch: { onPointerDownCapture: down, onPointerMoveCapture: move, onPointerUpCapture: up, onPointerCancelCapture: up },
  };
}
