/** Every draft, first to last, and their words on lines under those they spoke about. A press on a draft goes there. */
import { useEffect, useRef } from 'react';
import { Pic } from '../made/Pic.tsx';
import { hang } from './strip-words.ts';
import type { Beat } from './timing.ts';
import { useBoxSize } from './useBoxSize.ts';

const ROW = 34;
/** On a phone the strip is wider than the screen and goes along by itself. */
const NARROWEST = 38;

export function Strip({ beats, at, onShow }: { beats: Beat[]; at: number; onShow: (i: number) => void }) {
  const [box, size] = useBoxSize<HTMLDivElement>();
  const chosen = useRef<HTMLButtonElement>(null);
  const width = Math.max(size.w, beats.length * NARROWEST);
  const each = width / beats.length;
  const rows = Math.max(0, Math.min(3, Math.floor((size.h - 76) / ROW)));
  const items = beats.flatMap((b, i) => (b.draft.said.length ? [{ i, x: (i + 0.5) * each, words: b.draft.said[0].words }] : []));
  useEffect(() => {
    const el = box.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (at + 0.5) * each - el.clientWidth / 2;
  }, [at, each, box]);
  return (
    <div className="pm-strip" data-sideways ref={box}>
      {size.w > 0 && (
        <div style={{ width }}>
          <ol>
            {beats.map((b, i) => (
              <li key={b.draft.path}>
                <button ref={i === at ? chosen : undefined} className={i === at ? 'on' : ''} aria-label={`Draft ${i + 1}`} aria-current={i === at || undefined}
                  onClick={(e) => { e.currentTarget.blur(); onShow(i); }}>
                  <Pic pic={b.draft} wide={b.draft.cell ? 780 : 160} />
                </button>
              </li>
            ))}
          </ol>
          {rows > 0 && hang(items, width, rows).map((h) => (
            <span key={h.i} className={`pm-said${h.left ? ' left' : ''}${h.i === at ? ' on' : ''}`} style={{ left: h.x, height: (h.row + 1) * ROW - 4 }}
              onClick={() => onShow(h.i)}>
              <q>{h.text}</q>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
