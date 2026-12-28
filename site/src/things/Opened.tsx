/** The thing that is opened over the page, whichever it is. */
import { useRef, type ComponentType, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { OpenedClip } from './Clip.tsx';
import { useHere } from './here.tsx';
import { OpenedMarked } from '../markup/Marked.tsx';
import { OpenedFrame } from '../markup/OpenedFrame.tsx';
import { KeysFrom, useBeside, useKeyGuard, useStillPage } from './layer.ts';
import { close, useOpened } from './open.ts';
import { OpenedPicture } from './Picture.tsx';
import { OpenedSaid } from './Said.tsx';
import { OpenedScene } from './Scene.tsx';
import { OpenedShot } from './Shot.tsx';
import { OpenedSound } from './Sound.tsx';
import { OpenedTalk } from './Talk.tsx';
import type { Kind, Thing } from './thing.ts';

/** What a shot puts in place of the file's own name, and before what was said of it. */
export interface Head { name: string; lead: ReactNode }
export interface OpenedProps { of: string; at?: number; name?: string; cell?: Thing['cell']; head?: Head }

const OPENED: Record<Kind, ComponentType<OpenedProps>> = {
  clip: OpenedClip, picture: OpenedPicture, sound: OpenedSound, shot: OpenedShot, scene: OpenedScene,
  verdict: OpenedSaid, note: OpenedSaid, talk: OpenedTalk, frame: OpenedFrame, marked: OpenedMarked,
};

export function Opened() {
  const thing = useOpened();
  const dialog = useRef<HTMLDivElement>(null);
  useKeyGuard(dialog);
  return thing ? <Layer thing={thing} dialog={dialog} /> : null;
}

function Layer({ thing, dialog }: { thing: Thing; dialog: RefObject<HTMLDivElement | null> }) {
  const { steering } = useHere();
  const box = useBeside();
  useStillPage(dialog);
  const Inside = OPENED[thing.kind];
  return createPortal(
    <div className="opened-over" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className={`opened is-${thing.kind}`} role="dialog" aria-modal="true" tabIndex={-1} ref={dialog} data-hold>
        <KeysFrom.Provider value={dialog}><Inside key={`${thing.kind}:${thing.of}:${thing.cell?.x}-${thing.cell?.y}`} of={thing.of} at={thing.at} name={thing.name} cell={thing.cell} /></KeysFrom.Provider>
      </div>
      {steering.said && <div className="toast" role="status" onClick={steering.hush}>{steering.said}</div>}
    </div>, box);
}
