/**
 * What the director did between two messages: one low line with how many steps of each kind, and pressed, the list of them.
 * While it goes on it is the line at the foot of the talk that says what the director does now; when it ends it stays where
 * it is, and as open as it was. What goes on stands first; the counts stand at the end of the line, so that no longer or shorter word moves them.
 */
import { memo, useState } from 'react';
import { lasted, spanOf, summed, type Step } from '../../../shared/steps.ts';
import { Count } from '../../console/Count.tsx';
import { live as liveWords } from '../../director/rows.ts';
import { Spinner } from '../../ui/Spinner.tsx';
import { atHand, sameSteps } from './between.ts';
import { bareWords, countsOf, SIGNS } from './kinds.ts';
import { StepLine } from './StepLine.tsx';

interface Props { steps: Step[]; /** what the director does now, where this is the box it works in */ now?: string; /** a hand opened something that is to be read: the talk does not move to its foot for that */ onOpen: () => void }

export const StepBox = memo(function StepBox({ steps, now, onOpen }: Props) {
  const [open, setOpen] = useState(false);
  const live = now !== undefined;
  const wrong = steps.filter((s) => s.wrong).length;
  const at = atHand(steps);
  return (
    <section className={`dt-steps${open ? ' is-open' : ''}`}>
      <button type="button" className={`dt-steps-line${live ? ' is-live' : ''}`} aria-expanded={open} aria-label={live ? liveWords(at?.words ?? now) : `${summed(steps)}${wrong ? `, ${wrong} failed` : ''}`} onClick={() => { if (!open && !live) onOpen(); setOpen(!open); }}>
        {live ? <><Spinner /><span className="dt-steps-now">{at ? bareWords(at) : liveWords(now)}</span></> : <time>{lasted(spanOf(steps))}</time>}
        <span className="dt-counts">
          {countsOf(steps).map(({ kind, count, words }) => <span key={kind} data-tip={words}><Count sign={SIGNS[kind]} count={count} size={15} /></span>)}
          {wrong > 0 && <span className="is-wrong" data-tip={`${wrong} failed`}><Count sign="no" count={wrong} size={15} /></span>}
        </span>
        {live && steps.length > 0 && <span className="dt-counts is-all"><span><Count sign="queue" count={steps.length} size={15} /></span></span>}
        <i className="dt-steps-open" aria-hidden="true" />
      </button>
      {open && <ol>{steps.map((s) => <StepLine key={s.id} step={s} live={live} onOpen={onOpen} />)}</ol>}
    </section>
  );
}, (a, b) => a.now === b.now && a.onOpen === b.onOpen && sameSteps(a.steps, b.steps));
