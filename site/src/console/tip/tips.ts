/**
 * The one tip of the whole site. Anything says what it has to say in `data-tip` (tip.ts tells how it is read): it shows
 * when the pointer rests there, when the keyboard comes there, and at a tap where a tap does nothing else. It lies over
 * everything, an open dialog too, and takes no press itself. One listener for the page, started once (main.tsx).
 *
 * It comes only by a deed of the reader. Where the page moves under a resting pointer, or a dialog that closes and a window
 * that comes back give the focus to a thing, none comes. And it goes as soon as its reason is gone, also when no event says so.
 */
import { linesOf, placeOf } from './tip.ts';

/** the pointer rests so long without moving, in ms; within the second time after one tip the next comes at once */
const [RESTS, NEXT] = [650, 300];
/** a hand that rests still trembles, in px */
const TREMBLES = 3;
/** the keys that walk from thing to thing; the focus follows at once */
const [WALKS, AT_ONCE] = [/^(Tab|Arrow|Home$|End$|Page)/, 100];
/** so often an open tip looks whether its reason still stands, in ms */
const LOOKS = 200;
type Why = 'pointer' | 'focus' | 'tap';
/** With `data-tip-cut` its words stand on it already: the tip is only for when they are cut off there. */
const readsWhole = (el: HTMLElement) => 'tipCut' in el.dataset && ![...el.querySelectorAll('b, span, small')].some((part) => part.scrollWidth > part.clientWidth && getComputedStyle(part).textOverflow === 'ellipsis');
const ownsTap = (el: Element) => !!el.closest('button:not([data-tip-tap]), a, input, textarea, select, summary');

export function startTips(): () => void {
  const box = document.createElement('div');
  Object.assign(box, { id: 'the-tip', className: 'tip', popover: 'manual' });
  box.setAttribute('role', 'tooltip');
  let at: HTMLElement | undefined;
  let why: Why = 'pointer';
  let [later, gone, looks, walked] = [0, 0, 0, -Infinity];
  /** what the pointer is over, and where it came to rest */
  let waits: HTMLElement | undefined;
  let [x, y] = [0, 0];
  /** where the pointer was last seen: an event from the same spot is the page moving, not the hand */
  let [seenX, seenY] = [NaN, NaN];
  const of = (e: Event) => { const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-tip]'); return el && !readsWhole(el) ? el : undefined; };

  function draw(el: HTMLElement): void {
    box.replaceChildren(...linesOf(el.dataset.tip ?? '').map(({ words, value }) => {
      const p = document.createElement('p');
      p.append(words);
      if (value !== undefined) { const b = document.createElement('b'); b.append(value); p.append(b); }
      return p;
    }));
    const { left, top } = placeOf(el.getBoundingClientRect(), box.getBoundingClientRect(), { width: document.documentElement.clientWidth, height: innerHeight });
    Object.assign(box.style, { left: `${left}px`, top: `${top}px` });
  }
  const told = new MutationObserver(() => { if (at?.dataset.tip) draw(at); else hide(); });
  const stands = (el: HTMLElement, by: Why) => el.isConnected && (by === 'tap' || (by === 'pointer' ? el.matches(':hover') : document.hasFocus() && el.contains(document.activeElement)));
  function show(el: HTMLElement, by: Why): void {
    if (!el.dataset.tip || !stands(el, by)) return;
    if (at && at !== el) hide();
    why = by;
    if (!box.isConnected) document.body.append(box);
    at = el;
    // Shown anew it lies over what was opened since.
    if (box.matches(':popover-open')) box.hidePopover();
    box.showPopover();
    draw(el);
    el.setAttribute('aria-describedby', box.id);
    told.disconnect();
    told.observe(el, { attributes: true, attributeFilter: ['data-tip'] });
    clearInterval(looks);
    looks = window.setInterval(() => { if (at && !stands(at, why)) hide(); }, LOOKS);
  }
  function hide(): void {
    clearTimeout(later);
    clearInterval(looks);
    waits = undefined;
    if (!at) return;
    at.removeAttribute('aria-describedby');
    told.disconnect();
    at = undefined;
    gone = performance.now();
    if (box.matches(':popover-open')) box.hidePopover();
  }

  const over = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const el = of(e);
    if (el && el === at) return;
    const still = e.clientX === seenX && e.clientY === seenY;
    [seenX, seenY] = [e.clientX, e.clientY];
    const soon = !!at || performance.now() - gone < NEXT;
    hide();
    if (!el) return;
    if (soon && !still) return show(el, 'pointer');
    waits = el;
    // The page moved, not the hand: it waits for the first move.
    if (still) [x, y] = [e.clientX, e.clientY];
    else rest(e);
  };
  const rest = (e: PointerEvent) => { [x, y] = [e.clientX, e.clientY]; clearTimeout(later); const el = waits!; later = window.setTimeout(() => show(el, 'pointer'), RESTS); };
  /** none comes while the pointer moves */
  const move = (e: PointerEvent) => { [seenX, seenY] = [e.clientX, e.clientY]; if (waits && !at && Math.hypot(e.clientX - x, e.clientY - y) > TREMBLES) rest(e); };
  const focus = (e: FocusEvent) => { const el = of(e); if (el && performance.now() - walked < AT_ONCE && (e.target as Element).matches(':focus-visible')) show(el, 'focus'); };
  const blur = () => hide();
  let tapped: HTMLElement | undefined;
  const down = (e: PointerEvent) => { tapped = e.pointerType === 'touch' && at === of(e) ? at : undefined; hide(); };
  const click = (e: MouseEvent) => {
    const el = of(e);
    if (!el || ownsTap(e.target as Element) || !matchMedia('(hover: none)').matches) return;
    if (el !== tapped) show(el, 'tap');
  };
  const key = (e: KeyboardEvent) => { if (WALKS.test(e.key)) walked = performance.now(); if (e.key === 'Escape' && at) { hide(); e.preventDefault(); e.stopImmediatePropagation(); } };
  const quiet = { capture: true, passive: true };
  addEventListener('pointerover', over, quiet);
  addEventListener('pointermove', move, quiet);
  addEventListener('pointerdown', down, quiet);
  addEventListener('scroll', hide, quiet);
  document.addEventListener('focusin', focus);
  document.addEventListener('focusout', blur);
  document.documentElement.addEventListener('pointerleave', hide);
  addEventListener('blur', hide);
  addEventListener('click', click);
  addEventListener('keydown', key, true);
  return () => {
    hide();
    removeEventListener('pointerover', over, quiet); removeEventListener('pointermove', move, quiet); removeEventListener('pointerdown', down, quiet); removeEventListener('scroll', hide, quiet);
    document.removeEventListener('focusin', focus); document.removeEventListener('focusout', blur);
    document.documentElement.removeEventListener('pointerleave', hide);
    removeEventListener('blur', hide); removeEventListener('click', click); removeEventListener('keydown', key, true);
    box.remove();
  };
}
