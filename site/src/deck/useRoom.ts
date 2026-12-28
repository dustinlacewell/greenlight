/** The space a card has for its picture: the region's size, less the height of the name under it. */
import { useLayoutEffect, useState, type RefObject } from 'react';

export function useRoom(ref: RefObject<HTMLDivElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const room = ref.current;
    if (!room) return;
    const name = room.querySelector<HTMLElement>(':scope > .name');
    const look = () => setSize({ width: room.clientWidth, height: room.clientHeight - (name?.offsetHeight ?? 0) });
    const watch = new ResizeObserver(look);
    watch.observe(room);
    if (name) watch.observe(name);
    look();
    return () => watch.disconnect();
  }, [ref]);
  return size;
}
