/** The way to the night, the morning, the afternoon and the evening of a day: four buttons that stay above it. The one that is read now is marked. */
import { useEffect, useState, type RefObject } from 'react';
import { bringTo } from './bring.ts';
import type { Time } from './times.ts';

const rowIn = (room: HTMLElement | null, key?: string) => (key ? room?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`) : undefined);

/** The last part that has begun at the upper edge of the room. */
function useRead(room: RefObject<HTMLElement | null>, times: Time[]): string | undefined {
  const [read, setRead] = useState<string>();
  const keys = times.map((t) => t.row).join('|');
  useEffect(() => {
    const el = room.current;
    if (!el) return;
    const look = () => {
      const edge = el.getBoundingClientRect().top + 8;
      setRead(times.findLast((t) => { const row = rowIn(el, t.row); return row && row.getBoundingClientRect().top <= edge; })?.name);
    };
    look();
    el.addEventListener('scroll', look, { passive: true });
    return () => el.removeEventListener('scroll', look);
  }, [room, keys]);
  return read;
}

export function Times({ room, times }: { room: RefObject<HTMLElement | null>; times: Time[] }) {
  const read = useRead(room, times);
  return (
    <div className="hy-times" role="group" aria-label="Go to a part of the day">
      {times.map((t) => (
        <button key={t.name} type="button" disabled={!t.row} aria-current={t.name === read || undefined} onClick={() => bringTo(room.current, rowIn(room.current, t.row), true)}>{t.name}</button>
      ))}
    </div>
  );
}
