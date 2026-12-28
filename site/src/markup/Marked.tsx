/** A frame or a picture they drew on and sent: small where they said it; opened, whole with their drawing on it, and the film from there, or the picture without it. */
import { useState, type CSSProperties } from 'react';
import { pictureOf } from '../../shared/marked.ts';
import type { Entry, FilmInfo } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { useFacts } from '../deck/useFacts.ts';
import { Frame } from '../things/Frame.tsx';
import { Gone } from '../things/Gone.tsx';
import { useHere } from '../things/here.tsx';
import { open } from '../things/open.ts';
import { OpenLink } from '../things/OpenLink.tsx';
import type { OpenedProps } from '../things/Opened.tsx';
import { SaidOf } from '../things/SaidOf.tsx';
import { fileThing } from '../things/thing.ts';
import { length } from '../ui/format.ts';

const at = (e: Pick<Entry, 'note'>) => length(Math.floor(e.note?.second ?? 0));

export function MarkedFrame({ e }: { e: Pick<Entry, 'note'> }) {
  const picture = pictureOf(e.note?.marked);
  if (!picture) return null;
  return (
    <OpenLink thing={{ kind: 'marked', of: picture }} className="mk-small" title="See it large">
      <img src={thumbUrl(picture, undefined, 360)} alt="What you drew on" loading="lazy" decoding="async" />
      {e.note?.second !== undefined && <span>at {at(e)}</span>}
    </OpenLink>
  );
}

export function OpenedMarked({ of }: OpenedProps) {
  const { film } = useHere();
  const e = film.entries.find((x) => x.note?.marked === of);
  const timed = e?.note?.second !== undefined;
  const info = useFacts<FilmInfo>('film', timed ? e.note?.file : undefined);
  const [tall, setTall] = useState<number>();
  if (!e?.note?.file) return <Gone what="drawing" />;
  const { file, second = 0 } = e.note;
  return (
    <Frame name={timed ? `Your frame at ${at(e)}` : 'Your drawing'} acts={timed ? <button onClick={() => open(fileThing(file, { at: second }))}>Play from here</button>
      : <button onClick={() => open(fileThing(file))}>Without the drawing</button>}>
      <div className="opened-stage fills" style={{ '--tall': tall ?? (info?.width ? info.height / info.width : 1 / 2.39) } as CSSProperties}>
        <div className="picture-room plain"><span className="picture-whole"><img src={thumbUrl(of, undefined, 1280)} alt="With your drawing on it"
          onLoad={(p) => setTall(p.currentTarget.naturalHeight / p.currentTarget.naturalWidth)} /></span></div>
      </div>
      <div className="opened-side"><div className="opened-talk"><SaidOf e={e} whole /></div></div>
    </Frame>
  );
}
