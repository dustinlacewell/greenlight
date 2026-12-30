/** A step laid open: what was asked and what came back, side by side where the box is wide enough. Nothing in it scrolls; the talk does. */
import { useState } from 'react';
import type { StepWhole as Whole } from '../../../shared/steps.ts';
import { Act } from '../../console/Act.tsx';
import { folded, partsOfStep, type Part } from './parts.ts';

function Block({ name, text, wrong, waits }: Part) {
  const [all, setAll] = useState(false);
  const cut = all ? undefined : folded(text);
  return (
    <section className={`dt-part${wrong ? ' is-wrong' : name === 'Output' ? ' is-output' : ''}`} aria-label={name}>
      {name !== 'Input' && <h4>{name}</h4>}
      {waits ? <p>No output yet</p> : cut ? <><pre>{cut.head}</pre><Act className="dt-part-more" onClick={() => setAll(true)}>{cut.more}</Act><pre>{cut.tail}</pre></> : <pre>{text}</pre>}
    </section>
  );
}

export function StepWhole({ whole, wrong }: { whole?: Whole; wrong?: string }) {
  if (!whole) return <p className="dt-step-none">{wrong || 'Loading…'}</p>;
  const parts = partsOfStep(whole);
  if (!parts.length) return <p className="dt-step-none">No output</p>;
  return <div className={`dt-step-whole${parts.length > 1 ? ' is-pair' : ''}`}>{parts.map((p) => <Block key={p.name} {...p} />)}</div>;
}
