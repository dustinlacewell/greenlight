/** A frame or a picture they drew on, opened: whole with their drawing on it, and the film from there, or the picture without it. */
import { useState, type CSSProperties } from 'react';
import type { FilmInfo } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { useFacts } from '../deck/useFacts.ts';
import { Frame } from '../things/Frame.tsx';
import { Gone } from '../things/Gone.tsx';
import { useHere } from '../things/here.tsx';
import { open } from '../things/open.ts';
import type { OpenedProps } from '../things/Opened.tsx';
import { Remarks } from '../things/Remarks.tsx';
import { holding, postsOf } from '../room/spoken.ts';
import { threadsIn } from '../threads/useThreads.ts';
import { fileThing } from '../things/thing.ts';
import { markedAt } from './Marked.tsx';

export function OpenedMarked({ of }: OpenedProps) {
  const { film } = useHere();
  const e = film.entries.find((x) => x.note?.marked === of);
  const timed = e?.note?.second !== undefined;
  const info = useFacts<FilmInfo>('film', timed ? e.note?.file : undefined);
  const [tall, setTall] = useState<number>();
  if (!e?.note?.file) return <Gone what="drawing" />;
  const { file, second = 0 } = e.note;
  return (
    <Frame name={timed ? `Your frame at ${markedAt(e)}` : 'Your drawing'} acts={timed ? <button onClick={() => open(fileThing(file, { at: second }))}>Play from here</button>
      : <button onClick={() => open(fileThing(file))}>Without the drawing</button>}>
      <div className="opened-stage fills" style={{ '--tall': tall ?? (info?.width ? info.height / info.width : 1 / 2.39) } as CSSProperties}>
        <div className="picture-room plain"><span className="picture-whole"><img src={thumbUrl(of, undefined, 1280)} alt="With your drawing on it"
          onLoad={(p) => setTall(p.currentTarget.naturalHeight / p.currentTarget.naturalWidth)} /></span></div>
      </div>
      <div className="opened-side"><div className="opened-talk">
        <Remarks threads={holding(postsOf(threadsIn(film)), new Set([e]))} here={of} onSecond={(at) => open(fileThing(file, { at }))} empty="" />
      </div></div>
    </Frame>
  );
}
