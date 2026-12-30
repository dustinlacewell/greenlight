/** Where a slab stands that lifts off the desk at a key: under it, over it where there is no room, and never past the edge of the page. */
export function standAt(slab: HTMLElement, key: HTMLElement, high: number, wide = 200): void {
  const box = key.getBoundingClientRect();
  const below = box.bottom + high + 16 < innerHeight;
  Object.assign(slab.style, {
    left: `${Math.max(8, Math.min(box.left, innerWidth - wide - 8))}px`, minWidth: `${box.width}px`,
    top: below ? `${box.bottom + 5}px` : 'auto', bottom: below ? 'auto' : `${innerHeight - box.top + 5}px`,
  });
}
