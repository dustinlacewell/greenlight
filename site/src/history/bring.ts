/**
 * Brings something in a scrolling room into sight, and moves nothing but that room. `top`: to its upper edge, also when it is in sight already.
 * Rows out of sight have only a guessed height until they are drawn, so it looks again in the next few pictures of the screen.
 */
export function bringTo(room: HTMLElement | null, el: HTMLElement | null | undefined, top = false, again = 6): void {
  if (!room || !el) return;
  const [r, e] = [room.getBoundingClientRect(), el.getBoundingClientRect()];
  const seen = e.top >= r.top && e.bottom <= r.bottom;
  if (top || !seen) room.scrollTop += e.top - r.top - (top ? 0 : Math.max(0, (r.height - e.height) / 3));
  if (again > 0) requestAnimationFrame(() => bringTo(room, el, top, again - 1));
}
