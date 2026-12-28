/** The two movements of a card. Neither waits for anything, and neither takes a tap. */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A picture grows into what now stands there. The thing itself is moved, so that nothing lies over a player. */
export function grow(el: HTMLElement, from: DOMRect): void {
  if (still()) return;
  const to = el.getBoundingClientRect();
  if (!to.width || !to.height) return;
  el.animate([
    { transformOrigin: '0 0', transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width}, ${from.height / to.height})` },
    { transformOrigin: '0 0', transform: 'none' },
  ], { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' });
}

/** What was there leaves to the left, as a picture of itself over the new one. Called before the page changes. */
export function leave(el: HTMLElement | null): void {
  if (!el?.parentElement || still()) return;
  const ghost = el.cloneNode(true) as HTMLElement;
  for (const player of ghost.querySelectorAll('iframe, video')) player.remove();
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.classList.add('leaving');
  Object.assign(ghost.style, { left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px` });
  el.parentElement.append(ghost);
  // A row that was swiped stands where it was swiped to.
  const rows = el.querySelectorAll('.track');
  ghost.querySelectorAll('.track').forEach((row, i) => { row.scrollLeft = rows[i].scrollLeft; });
  ghost.animate([{ transform: 'none' }, { transform: 'translateX(-102%)' }], { duration: 240, easing: 'cubic-bezier(.4, 0, .6, 1)' })
    .finished.finally(() => ghost.remove());
}
