/** What happened, from morning to night. Today opens at its newest end and grows there; while one reads further up, a button tells of what came. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { dayOf, type HistoryDay } from '../../shared/history.ts';
import { historyAt, type At } from './address.ts';
import { bringTo } from './bring.ts';
import { NothingChosen } from './Choices.tsx';
import { Row } from './Row.tsx';
import { chosen } from './words.ts';
import { Works } from './Works.tsx';

const NEAR = 120;
const toEnd = (el: HTMLElement | null) => el?.scrollTo({ top: el.scrollHeight });

/** Stands at the end, and stays there while rows and pictures come, until one scrolls away. */
function useNewestEnd(room: RefObject<HTMLDivElement | null>, goesOn: boolean, hours: number[]) {
  const last = hours[hours.length - 1] ?? 0;
  const held = useRef(goesOn);
  const seen = useRef(last);
  const [fresh, setFresh] = useState(0);
  useLayoutEffect(() => {
    if (held.current) { toEnd(room.current); seen.current = last; } else setFresh(goesOn ? hours.filter((h) => h > seen.current).length : 0);
  }, [room, goesOn, last]);
  useEffect(() => {
    const el = room.current!;
    const list = el.firstElementChild!;
    const grown = new ResizeObserver(() => { if (held.current) toEnd(el); });
    grown.observe(list);
    const on = () => {
      held.current = goesOn && el.scrollHeight - el.scrollTop - el.clientHeight < NEAR;
      if (held.current) { seen.current = last; setFresh(0); }
    };
    // Only a hand lets go of the end: rows that find their size also move the page.
    const hand = ['wheel', 'touchmove', 'keydown', 'pointerup'] as const;
    const later = () => requestAnimationFrame(on);
    for (const e of hand) el.addEventListener(e, later, { passive: true });
    return () => { grown.disconnect(); for (const e of hand) el.removeEventListener(e, later); };
  }, [room, goesOn, last]);
  return { fresh, show: () => { held.current = true; toEnd(room.current); setFresh(0); } };
}

/** `room`: what scrolls, for the buttons above it. */
export function Feed({ day, at, room }: { day: HistoryDay; at: At; room: RefObject<HTMLDivElement | null> }) {
  const rows = chosen(day.rows, at.shot, at.dept);
  const goesOn = day.day === dayOf(Date.now());
  const { fresh, show } = useNewestEnd(room, goesOn && !at.row, rows.map((r) => r.ts));
  // A link to a row brings one to the row.
  useEffect(() => { if (at.row) bringTo(room.current, room.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(at.row)}"]`)); }, [at.row]);
  const all = !at.shot && !at.dept;
  return (
    <div className="hy-room" ref={room} tabIndex={-1}>
      <div className="hy-column">
        {all && <Works works={day.works} at={at} />}
        {!day.rows.length && <p className="hy-none">Nothing has happened on this day.</p>}
        {day.rows.length > 0 && !rows.length && <NothingChosen at={at} />}
        <ol className="hy-rows">{rows.map((r) => <Row key={r.key} row={r} places={day.places} to={historyAt({ ...at, row: r.key, message: undefined })} on={r.key === at.row} />)}</ol>
      </div>
      {fresh > 0 && <div className="hy-fresh" aria-live="polite"><button type="button" onClick={show}>{fresh} new</button></div>}
    </div>
  );
}
