/** The film as twelve stills along its time; under it what the viewer was meant to think, and what the stranger thought. */
import { type RefObject } from 'react';
import type { StrangerFilm } from '../../../server/read/stranger.ts';
import { length } from '../../ui/format.ts';
import { useBoxSize } from '../play/useBoxSize.ts';
import { capital, stretches, widthFor, type Cell } from './strip.ts';

interface Props {
  film: StrangerFilm; seconds: number; seen: Cell[]; meant: Cell[]; now: number; meantNow: number;
  /** the box that wears --at, how far the film is, from 0 to 1 */
  line: RefObject<HTMLDivElement | null>;
  onGo: (second: number) => void; onTouch: () => void;
}

const LEAST = { desk: 56, phone: 116 };
/** Left and right of the strip on a phone (stranger.css). */
const EDGE = 12;
const part = (n: number, of: number) => `${(100 * n) / of}%`;

function Row({ name, cells, now, seconds, className, onGo }: { name: string; cells: Cell[]; now: number; seconds: number; className: string; onGo: (second: number) => void }) {
  return (
    <section className={`st-row ${className}`}>
      <h2>{name}</h2>
      <ol>
        {cells.map((c, i) => (
          <li key={c.at} style={{ left: part(c.at, seconds), width: part(c.to - c.at, seconds) }}>
            <button className={i === now ? 'on' : ''} aria-current={i === now || undefined} aria-label={`${length(Math.floor(c.at))}, ${c.words}`} title={capital(c.words)}
              onClick={(e) => { if (e.detail) e.currentTarget.blur(); onGo(c.at); }}><span>{c.words}</span></button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Strip({ film, seconds, seen, meant, now, meantNow, line, onGo, onTouch }: Props) {
  const [box, size] = useBoxSize<HTMLDivElement>();
  const phone = size.w < 700;
  const gutter = phone ? 0 : 88;
  const width = widthFor(seen, seconds, size.w - (phone ? 2 * EDGE : gutter), phone ? LEAST.phone : LEAST.desk);
  const toPlace = (e: React.PointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onGo(Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width)) * seconds);
  };
  const strip = `/api/strip?p=${encodeURIComponent(film.path)}&v=${film.mtime}`;
  return (
    <div className="st-scroll" data-sideways ref={box} onPointerDown={onTouch} onWheel={onTouch}>
      {size.w > 0 && (
        <div className="st-line" ref={line} style={{ width: width + gutter }}>
          <div className="st-row st-film">
            <div className="st-stills" onClick={toPlace}
              onPointerDown={(e) => { if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={(e) => { if (e.pointerType === 'mouse' && e.buttons === 1) toPlace(e); }}>
              <img src={strip} alt="" draggable={false} />
              {stretches(film.feelings, seconds, width).map((s) => (
                <i key={s.from} className={s.mood} style={{ left: part(s.from, seconds), width: part(s.to - s.from, seconds) }}>{s.named && <b>{s.mood}</b>}</i>
              ))}
            </div>
          </div>
          {meant.length > 0 && <Row name="Meant" className="meant" cells={meant} now={meantNow} seconds={seconds} onGo={onGo} />}
          {seen.length > 0 && <Row name="Seen" className="seen" cells={seen} now={now} seconds={seconds} onGo={onGo} />}
          <i className="st-head" />
        </div>
      )}
    </div>
  );
}
