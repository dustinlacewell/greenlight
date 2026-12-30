/**
 * What the director did between two messages: one low line, and pressed, the list of it. While it goes on it is the line
 * at the foot of the talk that says what the director does now; when it ends it stays where it is, and as open as it was.
 */
import { memo, useLayoutEffect, useRef, useState } from 'react';
import { summed, type Step } from '../../../shared/steps.ts';
import { Spinner } from '../../ui/Spinner.tsx';
import { atHand, sameSteps } from './between.ts';
import { StepLine } from './StepLine.tsx';

/** so near its foot the list goes on with what comes */
const NEAR = 24;

interface Props { steps: Step[]; /** what the director does now, where this is the box it works in */ now?: string; /** a hand opened one that has more under it: the talk does not move to its foot for that */ onOpen: () => void }

export const StepBox = memo(function StepBox({ steps, now, onOpen }: Props) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const atFoot = useRef(false);
  const live = now !== undefined;
  const wrong = steps.filter((s) => s.wrong).length;
  useLayoutEffect(() => { if (open && atFoot.current) list.current!.scrollTop = list.current!.scrollHeight; }, [open, steps]);
  return (
    <section className={`dt-steps${live ? ' is-live' : ''}`}>
      <button type="button" className="dt-steps-line" aria-expanded={open} onClick={() => { atFoot.current = live; if (!open && !live) onOpen(); setOpen(!open); }}>
        {live && <Spinner />}
        <span>{live ? atHand(steps)?.words ?? now : summed(steps)}</span>
        {wrong > 0 && !live && <b>{wrong} went wrong</b>}
        {live && <small>{steps.length} so far</small>}
        <i aria-hidden="true" />
      </button>
      {open && (
        <ol ref={list} className="roll" onScroll={({ currentTarget: el }) => { atFoot.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR; }}>
          {steps.map((s) => <StepLine key={s.id} step={s} live={live} />)}
        </ol>
      )}
    </section>
  );
}, (a, b) => a.now === b.now && a.onOpen === b.onOpen && sameSteps(a.steps, b.steps));
