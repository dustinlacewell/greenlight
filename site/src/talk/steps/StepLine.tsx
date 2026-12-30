/** One step: its sign, what it was about, how long it took. One that has to do with a maker says its departments. Pressed, it opens to the whole of it. */
import { useState } from 'react';
import { lasted, type Step } from '../../../shared/steps.ts';
import { Icon } from '../../deck/icons.tsx';
import { Spinner } from '../../ui/Spinner.tsx';
import { runs } from './between.ts';
import { useWho } from './crew.ts';
import { bareWords, kindOf, LABELS, SIGNS } from './kinds.ts';
import { messageIn } from './member.ts';
import { reasonOf } from './parts.ts';
import { StepWhole } from './StepWhole.tsx';
import { useWhole } from './useWhole.ts';

export function StepLine({ step, live, onOpen }: { step: Step; live: boolean; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  const kind = kindOf(step);
  const ofCrew = kind === 'maker' || kind === 'message';
  const { whole, wrong } = useWhole(step, open || !!step.wrong || ofCrew);
  const who = useWho(ofCrew ? whole : undefined);
  const words = (kind === 'message' && messageIn(whole?.asked).subject) || bareWords(step);
  const reason = step.wrong ? (whole ? reasonOf(whole.said) : 'Failed') : '';
  return (
    <li className={step.wrong ? 'is-wrong' : ''}>
      <button type="button" className="dt-step" aria-expanded={open} data-tip={[who, words, reason].filter(Boolean).join('\n')} data-tip-cut="" onClick={() => { if (!open) onOpen(); setOpen(!open); }}>
        <i className="dt-step-sign" role="img" aria-label={LABELS[kind]} data-tip={LABELS[kind]}>{live && runs(step) ? <Spinner /> : <Icon name={SIGNS[kind]} size={15} />}</i>
        <span>{who && <><strong>{who}</strong> · </>}{words}</span>
        {reason ? <b>{reason}</b> : step.beside && !ofCrew ? <small>background</small> : <i />}
        <time>{step.took !== undefined ? lasted(step.took) : ''}</time>
      </button>
      {open && <StepWhole whole={whole} wrong={wrong} />}
    </li>
  );
}
