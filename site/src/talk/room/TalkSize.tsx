/** How full the talk is, as a key: pressed, a slab says it whole. There they choose where it is made shorter by itself, or do it now. */
import { useEffect, useRef, useState } from 'react';
import type { Size } from '../../../shared/director.ts';
import { Choice } from '../../console/Bank.tsx';
import { Key } from '../../console/Key.tsx';
import { standAt } from '../../console/slab.ts';
import { beginsWords, chosenWindow, ofTalk, tokens, windows } from './size.ts';
import { Reading } from './Reading.tsx';

/** the measure of the slab, in px */
const [WIDE, HIGH] = [348, 215];

interface Props { size: Size; working: boolean; disabled: boolean; onWindow: (tokens: number) => Promise<void>; onCompact: () => Promise<void> }

export function TalkSize({ size, working, disabled, onWindow, onCompact }: Props) {
  const [open, setOpen] = useState(false);
  const [wrong, setWrong] = useState('');
  /** what was pressed stands at once; the talk tells it after */
  const [chosen, setChosen] = useState<number>();
  const [asked, setAsked] = useState(false);
  const [key, slab] = [useRef<HTMLButtonElement>(null), useRef<HTMLDivElement>(null)];
  useEffect(() => setChosen(undefined), [size.chosen]);
  useEffect(() => setAsked(false), [size.compacting, size.used]);
  const all = windows(size.most);
  const at = chosen ?? chosenWindow(all, size.chosen);
  const goes = asked || !!size.compacting;
  const tried = (job: Promise<void>, undo: () => void) => { setWrong(''); void job.catch((e: Error) => { undo(); setWrong(e.message); }); };
  return (
    <>
      <Key ref={key} className="dt-size-key" on={open} dark aria-pressed={undefined} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} busy={goes}
        onClick={() => { if (open) return slab.current!.hidePopover(); standAt(slab.current!, key.current!, HIGH, WIDE); slab.current!.showPopover(); }}><Reading of={ofTalk(size)} /></Key>
      <div ref={slab} popover="auto" role="dialog" aria-label="How full the talk is" className="slab dt-size" onToggle={(e) => setOpen(e.newState === 'open')}>
        <p><b>{tokens(size.used)}</b> tokens in this talk{size.most ? `, of ${tokens(size.most)} at most` : ''}</p>
        <h3>Compact by itself at</h3>
        <Choice className="is-even" label="Compact by itself at" of={all.map((n) => ({ is: String(n), words: tokens(n), title: n === size.most ? 'As large as it goes' : undefined }))} chosen={at === undefined ? undefined : String(at)}
          onChoose={(n) => { setChosen(+n); tried(onWindow(+n), () => setChosen(undefined)); }} />
        <p className="dt-size-now">{beginsWords(size, at)}</p>
        <div className="dt-size-foot">
          <span role="status">{wrong || (goes ? (working ? 'Waits for the work in hand' : 'The talk is made shorter now') : working ? 'Comes after the work in hand' : '')}</span>
          <Key busy={goes} disabled={goes} onClick={() => { setAsked(true); tried(onCompact(), () => setAsked(false)); }}>{goes ? 'Compacting' : 'Compact now'}</Key>
        </div>
      </div>
    </>
  );
}
