/** One step: its sign, what it was about, how long it took. One that has to do with a maker says its departments. Pressed, it opens to the whole of it. */
import { useState } from 'react';
import { lasted, type Step } from '../../../shared/steps.ts';
import { useLine, useSeen } from '../../short/useShort.ts';
import '../../short/short.css';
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
  // Older talks do not mark a command without words; they call it by these.
  const bare = kind === 'command' && (!!step.bare || /^(?:Running|Runs) a command$/.test(step.words));
  const [ref, seen] = useSeen(bare);
  const { whole, wrong } = useWhole(step, open || !!step.wrong || ofCrew || (bare && seen));
  const line = useLine(bare && whole?.asked ? { kind: 'command', shown: step.words, parts: [{ who: step.by ?? 'director', text: whole.asked }] } : undefined, seen);
  const who = useWho(ofCrew ? whole : undefined);
  const words = (kind === 'message' && messageIn(whole?.asked).subject) || bareWords(step);
  const reason = step.wrong ? (whole ? reasonOf(whole.said) : 'Failed') : '';
  return (
    <li ref={ref} className={step.wrong ? 'is-wrong' : ''}>
      <button type="button" className="dt-step" aria-expanded={open} data-tip={[who, line, words, reason].filter(Boolean).join('\n')} data-tip-cut="" onClick={() => { if (!open) onOpen(); setOpen(!open); }}>
        <i className="dt-step-sign" role="img" aria-label={LABELS[kind]} data-tip={LABELS[kind]}>{live && runs(step) ? <Spinner /> : <Icon name={SIGNS[kind]} size={15} />}</i>
        <span>{who && <><strong>{who}</strong> · </>}{line ? <span className="short-about">{line}</span> : words}</span>
        {reason ? <b>{reason}</b> : step.beside && !ofCrew ? <small>background</small> : <i />}
        <time>{step.took !== undefined ? lasted(step.took) : ''}</time>
      </button>
      {open && <StepWhole whole={whole} wrong={wrong} />}
    </li>
  );
}
