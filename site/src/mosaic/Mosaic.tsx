/**
 * Pictures, films and sounds in the middle of a talk: whole, in rows of one width, each in its own shape. A picture opens
 * large. A film plays where it stands and takes the whole width while it does. Its row is arranged anew when a shape is known.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { keyOf, type Shown } from '../../shared/embeds.ts';
import { fileUrl } from '../api.ts';
import { HeartRow } from '../heart/Heart.tsx';
import { kindOfPath } from '../shot/kind.ts';
import { quietOthers } from '../shot/Playing.tsx';
import { arrangeAround, heightOf } from './arrange.ts';
import { shapeOf } from './shapes.ts';
import { Tile } from './Tile.tsx';
import '../styles/mosaic.css';

const GAP = 6;
const AGAIN = 5000;
/** `most`: how tall one may be, in px. `name`: what each is called where it has no words of its own. */
interface Props { of: Shown[]; most?: number; name?: string }

function useWidth() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setWidth(el.clientWidth);
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => watch.disconnect();
  }, []);
  return { box, width };
}

export function Mosaic({ of, most = 460, name }: Props) {
  const { box, width } = useWidth();
  const [, shaped] = useState(0);
  // By name, never by object: the message is read anew when others come, and what plays has to go on.
  const [gone, setGone] = useState<readonly string[]>([]);
  const [playing, setPlaying] = useState<string>();
  const again = useRef(new Set<string>());
  /** A site that is just started again does not answer for a moment: it is asked for once more. */
  const lost = (one: Shown) => {
    const key = keyOf(one);
    setGone((g) => [...g, key]);
    if (again.current.has(key)) return;
    again.current.add(key);
    setTimeout(() => setGone((g) => g.filter((k) => k !== key)), AGAIN);
  };
  const here = of.filter((s) => !gone.includes(keyOf(s)));
  const seen = here.filter((s) => kindOfPath(s.file) !== 'audio');
  const sounds = here.filter((s) => kindOfPath(s.file) === 'audio');
  const missing = of.filter((s) => s.meant && gone.includes(keyOf(s)));
  const shapes = seen.map(shapeOf);
  const at = seen.findIndex((s) => keyOf(s) === playing);
  const rows = width ? arrangeAround(shapes, { width, gap: GAP, most }, at < 0 ? undefined : at) : [];
  return (
    <div ref={box} className={`mosaic${here.length || missing.length ? '' : ' is-empty'}`}>
      {rows.map(({ from, many }) => {
        const [inRow, theirs] = [seen.slice(from, from + many), shapes.slice(from, from + many)];
        const height = Math.min(most, heightOf(theirs, { width, gap: GAP }));
        return (
          <div key={keyOf(inRow[0])} className="mosaic-row" style={{ gridTemplateColumns: theirs.map((s) => `minmax(0, ${s}fr)`).join(' '), maxWidth: Math.ceil(height * theirs.reduce((a, b) => a + b, 0) + GAP * (many - 1)) }}>
            {inRow.map((one, i) => (
              <Tile key={keyOf(one)} one={one} name={name} shape={theirs[i]} width={height * theirs[i]} playing={keyOf(one) === playing}
                onPlay={() => setPlaying(keyOf(one))} onShape={() => shaped((n) => n + 1)} onGone={() => lost(one)} />
            ))}
          </div>
        );
      })}
      {sounds.map((s) => (
        <div key={s.file} className="mosaic-sound">
          {s.caption && <p>{s.caption}</p>}
          <HeartRow file={s.file}><audio controls preload="none" src={`${fileUrl(s.file)}${s.at ? `#t=${s.at}` : ''}`} onPlay={(e) => quietOthers(e.currentTarget)} onError={() => lost(s)} /></HeartRow>
        </div>
      ))}
      {missing.map((s) => <p key={s.file} className="mosaic-missing">Not there any more: {s.caption ?? <code>{s.file}</code>}</p>)}
    </div>
  );
}
