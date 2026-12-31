/** The head of a department: the picture it is known by, its name, what it answers for, and what it is on now. */
import type { CSSProperties } from 'react';
import type { Room } from '../../../server/departments/shapes.ts';
import { faceUrl } from '../../screen/sheets.ts';
import { OpenLink } from '../../things/OpenLink.tsx';
import { fileThing } from '../../things/thing.ts';
import { AliveDot } from '../../ui/AliveDot.tsx';
import { hours } from '../../ui/format.ts';
import { Thumb } from '../../ui/Thumb.tsx';
import { mediaOfPic } from '../shot-of.ts';
import { DeptFace } from '../DeptFace.tsx';
import type { onNow } from './of.ts';

export function Head({ room, now }: { room: Room; now: ReturnType<typeof onNow> }) {
  const { best } = room;
  return (
    <header className="pf-head" data-title={room.name}>
      {/* The large picture takes a moment to be made: until it is there the small one stands under it. */}
      {best && (
        <OpenLink thing={fileThing(best.path, { name: best.name })} className="pf-cover" title={best.name} aria-label={`Open ${best.name ?? 'the picture'} large`} style={{ '--face': `url("${faceUrl(mediaOfPic(best))}")` } as CSSProperties}>
          <Thumb path={best.path} v={best.mtime} width={1600} bare />
        </OpenLink>
      )}
      {room.face && <DeptFace face={room.face} className="pf-face" width={240} />}
      <h1>{room.name}</h1>
      {room.question && <p>{room.question}</p>}
      {now && <p className="pf-now">{now.live && <AliveDot />}<span>{hours(now.says)}</span></p>}
    </header>
  );
}
