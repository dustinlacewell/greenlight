/** A picture, a film, a sound or mere words as a card: its picture, its name, its length. The mouse runs through a film; a press opens it at the second that lies under the mouse. */
import { useState, useSyncExternalStore, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { Media } from '../../shared/types.ts';
import { Icon } from '../deck/icons.tsx';
import { length } from '../ui/format.ts';
import { Face } from './Face.tsx';
import { onSheets, RANK, sheetOf, wantSheet } from './sheets.ts';
import { Sign } from './signs.tsx';

/** nearer to the edge than this one means the start */
const START = .03;

interface Props {
  /** none: it is words only */
  media?: Media; name: string; title?: string;
  /** under its name */
  line?: string;
  /** it stands large elsewhere on the page; `running`: what its picture shows meanwhile */
  open?: boolean; running?: ReactNode;
  /** on the picture, and beside the name */
  tag?: ReactNode; mark?: ReactNode;
  onOpen: (second: number) => void;
}

export function Card({ media, name, title, line, open = false, running, tag, mark, onOpen }: Props) {
  const film = media?.kind === 'video';
  const [over, setOver] = useState<number>();
  useSyncExternalStore(onSheets, () => over !== undefined && !!media && !!sheetOf(media), () => false);
  /** How far into the film the pointer stands on its picture. */
  const share = (e: MouseEvent) => {
    const r = e.currentTarget.querySelector('i')!.getBoundingClientRect();
    return film && media.seconds && e.clientY < r.bottom ? Math.max(0, Math.min(.99, (e.clientX - r.left) / r.width)) : undefined;
  };
  const moved = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || open) return;
    const at = share(e);
    if (at !== undefined) wantSheet(media!, RANK.hand);
    setOver(at === undefined ? undefined : at * media!.seconds!);
  };
  const press = (e: MouseEvent) => {
    const at = (matchMedia('(hover: hover)').matches && share(e)) || 0;
    setOver(undefined);
    onOpen(at > START ? at * media!.seconds! : 0);
  };
  return (
    <div className={`ed-card${open ? ' open' : ''}${!media || media.kind === 'audio' ? ' bare' : ''}`} role="button" tabIndex={0} aria-current={open || undefined} title={title} data-file={media?.path}
      onPointerMove={moved} onPointerLeave={() => setOver(undefined)} onClick={press} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onOpen(0); } }}>
      <i>{tag}{!media ? <Icon name="words" size={22} /> : media.kind === 'audio' ? <Sign name="sound" /> : film && open && running ? running : <Face film={media} second={over} />}</i>
      <p><b>{name}</b>{mark}{film && !!media.seconds && <span>{length(media.seconds)}</span>}</p>
      {line && <small>{line}</small>}
    </div>
  );
}
