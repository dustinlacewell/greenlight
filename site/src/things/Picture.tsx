/**
 * A picture. Opened, it stands whole; "Full size" shows its own dots. A click hangs a note on that point, and on a
 * phone, where a finger is too thick for a point, it goes closer. One still of a sheet stands alone, as large as it can.
 */
import { useState } from 'react';
import type { MadeCell } from '../../server/model/made-types.ts';
import { cutUrl, fileUrl, thumbUrl } from '../api.ts';
import { Pic } from '../desk/made/Pic.tsx';
import type { Mark } from '../film/FilmView.tsx';
import { MarkPicture } from '../markup/MarkFrame.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { useAlong } from './along.ts';
import { onSheet, onStill } from './cell.ts';
import { factsOf, type FileFacts } from './file-facts.ts';
import { useHere } from './here.tsx';
import type { OpenedProps } from './Opened.tsx';
import { OpenedFile } from './OpenedFile.tsx';
import { SmallFile, type FileProps } from './SmallFile.tsx';
import { ToFolder } from './ToFolder.tsx';
import { Arrows } from './TurnOn.tsx';
import { useTurn, type Turn } from './useTurn.ts';

export const Picture = (props: FileProps) => <SmallFile {...props} icon="zoom" />;

const place = (x: number, y: number) => ({ left: `${x * 100}%`, top: `${y * 100}%` });

export function OpenedPicture({ of, name, head, cell }: OpenedProps) {
  const { film, index } = useHere();
  const [mark, setMark] = useState<Mark>();
  const [tall, setTall] = useState(cell && cell.h / cell.w);
  const facts = factsOf(of, film, index, name);
  const along = useAlong(of);
  return (
    <OpenedFile facts={facts} head={head} cell={cell} tall={tall} mark={mark} onUnmark={() => setMark(undefined)}>
      <Arrows along={along} />
      <Whole facts={facts} cell={cell} turn={along?.turn} onTall={cell ? undefined : setTall} mark={mark} onMark={setMark} />
      {cell ? <div className="mk-bar"><ToFolder file={of} /></div> : <MarkPicture file={of} />}
    </OpenedFile>
  );
}

interface WholeProps { facts: FileFacts; cell?: MadeCell; turn?: Turn; onTall?: (tall: number) => void; mark?: Mark; onMark?: (m: Mark) => void }

function Whole({ facts, cell, turn, onTall, mark, onMark }: WholeProps) {
  const { media, said, name } = facts;
  const phone = usePhone();
  const [real, setReal] = useState(false);
  const [gone, setGone] = useState(false);
  const swipe = useTurn(turn, !real);
  if (gone) return <p className="nothing-yet">This picture could not be opened here.</p>;
  const press = (e: React.MouseEvent<HTMLElement>) => {
    if (phone) return setReal(!real);
    const r = e.currentTarget.getBoundingClientRect();
    onMark?.({ file: media.path, ...onSheet((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, cell) });
  };
  const src = cell ? cutUrl(media.path, cell, media.mtime) : phone ? thumbUrl(media.path, media.mtime, 1280) : fileUrl(media.path, media.mtime);
  const pins = said.flatMap((e) => {
    const at = e.note?.x !== undefined && onStill(e.note.x, e.note.y!, cell);
    // A note on a still as a whole was sent with its middle: that is no point they chose.
    const whole = cell && at && Math.abs(at.x - 0.5) < 0.005 && Math.abs(at.y - 0.5) < 0.005;
    return at && !whole ? [<i key={e.id} className="pin" title={e.body} style={place(at.x, at.y)} />] : [];
  });
  const own = mark?.x !== undefined && onStill(mark.x, mark.y!, cell);
  return (
    <>
      <div className={`picture-room${real ? ' real' : ''}${onMark || phone ? '' : ' plain'}`} {...swipe}>
        <div className="picture-whole">
          {cell && <Pic pic={{ path: media.path, mtime: media.mtime, cell }} wide={1280} />}
          <img src={src} alt={name} onClick={press} onLoad={(e) => onTall?.(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)} onError={() => setGone(true)} />
          {pins}
          {own && <i className="pin new" style={place(own.x, own.y)} />}
        </div>
      </div>
      {!phone && !cell && <button className="picture-size" onClick={() => setReal(!real)}>{real ? 'Whole picture' : 'Full size'}</button>}
    </>
  );
}
