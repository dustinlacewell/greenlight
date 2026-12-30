/**
 * The edge of a side that can be pulled: with the pointer, or with the arrow keys. Two presses give the first width back.
 * It stands right behind its side, in the same parent; that parent gets `--side-wide`, and its style lays the page out with
 * it. Where the page has no room for a side, its style leaves `.side-edge` hidden.
 */
import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { byKey, keep, kept, within, type SideOf } from './side.ts';
import '../../styles/side.css';

export function SideEdge({ side }: { side: SideOf }) {
  const edge = useRef<HTMLDivElement>(null);
  const page = () => edge.current!.parentElement!;
  const wide = () => (edge.current!.previousElementSibling as HTMLElement).offsetWidth;
  const lay = (asked: number) => {
    page().style.setProperty('--side-wide', `clamp(${side.least}px, ${asked}px, ${side.most * 100}cqw)`);
    edge.current!.setAttribute('aria-valuenow', String(asked));
  };
  const put = (asked: number, lasts = true) => {
    const fits = within(side, asked, page().clientWidth);
    lay(fits);
    if (lasts) keep(side, fits);
  };
  // What was kept is not cut to a small window: in a larger one it is whole again.
  useLayoutEffect(() => lay(kept(side)), [side]);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    e.preventDefault();
    const [el, from, was] = [e.currentTarget, e.clientX, wide()];
    const done = new AbortController();
    const end = () => { done.abort(); page().classList.remove('side-pulls'); if (wide() !== was) keep(side, wide()); };
    el.setPointerCapture(e.pointerId);
    page().classList.add('side-pulls');
    el.addEventListener('pointermove', (m) => { const by = (m as globalThis.PointerEvent).clientX - from; put(side.at === 'left' ? was + by : was - by, false); }, { signal: done.signal });
    el.addEventListener('lostpointercapture', end, { signal: done.signal });
  };
  const key = (e: KeyboardEvent) => {
    const next = byKey(side, e.key, wide());
    if (next === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    put(next);
  };
  return <div ref={edge} className={`side-edge is-${side.at}`} role="separator" aria-orientation="vertical" aria-label={`Width of ${side.name}`} aria-valuemin={side.least} tabIndex={0}
    onPointerDown={down} onKeyDown={key} onDoubleClick={() => put(side.first)} />;
}
