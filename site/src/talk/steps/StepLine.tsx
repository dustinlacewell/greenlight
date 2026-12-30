/** One step: its sign, what it was, how long it took. Pressed, it opens to the whole of it, which is fetched only then. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { lasted, type Step, type StepKind, type StepWhole } from '../../../shared/steps.ts';
import { Icon, type IconName } from '../../deck/icons.tsx';
import { Spinner } from '../../ui/Spinner.tsx';
import { runs } from './between.ts';

const SIGNS: Record<StepKind, IconName> = { command: 'command', read: 'page', write: 'pen', look: 'seek', maker: 'crew', web: 'web', other: 'onward' };
const HEADS: Record<StepKind, string> = { command: 'Command', read: 'Asked for', write: 'Change', look: 'Looked for', maker: 'Order', web: 'Asked for', other: 'Asked for' };

function Whole({ step }: { step: Step }) {
  const [whole, setWhole] = useState<StepWhole>();
  const [wrong, setWrong] = useState('');
  // One that still ran when it was opened is fetched again at its end.
  useEffect(() => {
    let here = true;
    void (async () => {
      try {
        const answer = await fetch(`/api/director/steps/${encodeURIComponent(step.id)}`);
        if (!here) return;
        if (!answer.ok) return setWrong(answer.status === 404 ? 'It is not kept any more.' : 'It could not be fetched.');
        setWhole(((await answer.json()) as { step: StepWhole }).step);
        setWrong('');
      } catch { if (here) setWrong('The site does not answer.'); }
    })();
    return () => { here = false; };
  }, [step.id, step.took]);
  const box = useRef<HTMLDivElement>(null);
  // It opens into sight, also at the foot of the list.
  useLayoutEffect(() => { box.current?.parentElement?.scrollIntoView({ block: 'nearest' }); }, [whole]);
  if (!whole) return <p className="dt-step-whole">{wrong || 'Fetching it'}</p>;
  return (
    <div className="dt-step-whole" ref={box}>
      {whole.asked && <><h4>{HEADS[step.kind]}</h4><pre tabIndex={0}>{whole.asked}</pre></>}
      {whole.said ? <><h4>{step.wrong ? 'What went wrong' : 'What came back'}</h4><pre tabIndex={0}>{whole.said}</pre></> : <p>{step.took === undefined ? 'It runs. Nothing came back yet.' : 'Nothing came back.'}</p>}
    </div>
  );
}

export function StepLine({ step, live }: { step: Step; live: boolean }) {
  const [open, setOpen] = useState(false);
  const now = live && runs(step);
  return (
    <li className={step.wrong ? 'is-wrong' : ''}>
      <button type="button" className="dt-step" aria-expanded={open} title={step.words} onClick={() => setOpen(!open)}>
        {now ? <Spinner /> : <Icon name={SIGNS[step.kind]} size={14} />}
        <span>{step.words}</span>
        {step.wrong && <b>went wrong</b>}
        {step.beside && <small>{step.took === undefined ? 'goes on beside' : 'beside'}</small>}
        <time>{step.took !== undefined ? lasted(step.took) : now ? 'now' : ''}</time>
      </button>
      {open && <Whole step={step} />}
    </li>
  );
}
