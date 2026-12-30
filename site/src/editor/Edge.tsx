/** The edge between the film and its library, on a desk: pull it, or move it with the arrow keys. Two presses give the first width back. */
import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { FIRST, LEAST, byKey, keep, kept, within } from './side.ts';

export function Edge() {
  const edge = useRef<HTMLDivElement>(null);
  const page = () => edge.current!.closest<HTMLElement>('.ed')!;
  const put = (wide: number, lasts = true) => {
    const fits = within(wide, page().clientWidth);
    page().style.setProperty('--lib-asked', `${fits}px`);
    edge.current!.setAttribute('aria-valuenow', String(fits));
    if (lasts) keep(fits);
  };
  // What was kept is not cut to a small window: in a larger one it is whole again.
  useLayoutEffect(() => { page().style.setProperty('--lib-asked', `${kept()}px`); edge.current!.setAttribute('aria-valuenow', String(kept())); }, []);
  const wide = () => page().querySelector<HTMLElement>('.ed-lib')!.offsetWidth;
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    e.preventDefault();
    const [el, from, was] = [e.currentTarget, e.clientX, wide()];
    const done = new AbortController();
    const end = () => { done.abort(); page().classList.remove('ed-pulling'); if (wide() !== was) keep(wide()); };
    el.setPointerCapture(e.pointerId);
    page().classList.add('ed-pulling');
    el.addEventListener('pointermove', (m) => put(was + from - (m as globalThis.PointerEvent).clientX, false), { signal: done.signal });
    el.addEventListener('lostpointercapture', end, { signal: done.signal });
  };
  const key = (e: KeyboardEvent) => {
    const next = byKey(e.key, wide());
    if (next === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    put(next);
  };
  return <div ref={edge} className="ed-edge" role="separator" aria-orientation="vertical" aria-label="Width of the library" aria-valuemin={LEAST} tabIndex={0}
    onPointerDown={down} onKeyDown={key} onDoubleClick={() => put(FIRST)} />;
}
