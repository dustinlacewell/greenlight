/** How full the talk is: pressed, a slab says it whole. There they choose where it is made shorter by itself, or do it now. */
import { useEffect, useState } from 'react';
import type { Size } from '../../../shared/director.ts';
import { Dot } from '../../console/Dot.tsx';
import { Act } from '../../console/Act.tsx';
import { useSlab } from '../../console/useSlab.ts';
import { beginsWords, chosenWindow, ofTalk, tokens, windows } from './size.ts';
import { Gauge } from '../dock/Gauge.tsx';

/** the measure of the slab, in px */
const [WIDE, HIGH] = [318, 200];

interface Props { size?: Size; working: boolean; disabled: boolean; onWindow: (tokens: number) => Promise<void>; onCompact: () => Promise<void> }

export function TalkSize({ size, working, disabled, onWindow, onCompact }: Props) {
  const { ofKey: { dark: _, on: __, ...ofKey }, ofSlab } = useSlab(WIDE, HIGH);
  const [wrong, setWrong] = useState('');
  /** what was pressed stands at once; the talk tells it after */
  const [chosen, setChosen] = useState<number>();
  const [asked, setAsked] = useState(false);
  useEffect(() => setChosen(undefined), [size?.chosen]);
  useEffect(() => setAsked(false), [size?.compacting, size?.used]);
  const all = windows(size?.most);
  const at = chosen ?? chosenWindow(all, size?.chosen);
  const goes = asked || !!size?.compacting;
  const tried = (job: Promise<void>, undo: () => void) => { setWrong(''); void job.catch((e: Error) => { undo(); setWrong(e.message); }); };
  return (
    <>
      <Gauge of={ofTalk(size)} {...ofKey} disabled={!size || disabled} />
      {size && <div {...ofSlab} aria-label="Context" className="slab dt-size">
        <p><b>{tokens(size.used)}</b>{size.most ? ` of ${tokens(size.most)}` : ''} tokens</p>
        <h3>Auto-compact at</h3>
        <div className="dt-sizes" role="radiogroup" aria-label="Auto-compact at">
          {all.map((n) => <label key={n} className={n === at ? 'is-at' : ''}><span>{tokens(n)}</span><Dot chosen={n === at} says={tokens(n)} onClick={() => { setChosen(n); tried(onWindow(n), () => setChosen(undefined)); }} /></label>)}
        </div>
        <p className="dt-size-now">{beginsWords(size, at)}</p>
        <div className="dt-size-foot">
          <span role="status">{wrong || (goes ? (working ? 'Queued' : '') : working ? 'Runs after this turn' : '')}</span>
          <Act filled busy={goes} disabled={goes} onClick={() => { setAsked(true); tried(onCompact(), () => setAsked(false)); }}>{goes ? 'Compacting…' : 'Compact now'}</Act>
        </div>
      </div>}
    </>
  );
}
