/** A step laid open: what was asked and what came back, side by side where the box is wide enough. Nothing in it scrolls; the talk does. */
import { useContext, useState } from 'react';
import type { StepWhole as Whole } from '../../../shared/steps.ts';
import { Act } from '../../console/Act.tsx';
import { folded, partsOfStep, picturesOf, type Part } from './parts.ts';
import { StepsDoor } from './useWhole.ts';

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

/** As it was seen: small at first, pressed as wide as the box. One that is not kept any more stands there in words. */
function Picture({ address }: { address: string }) {
  const [large, setLarge] = useState(false);
  const [gone, setGone] = useState(false);
  if (gone) return <p className="dt-step-none">Picture no longer available</p>;
  return (
    <button type="button" className={`dt-step-picture${large ? ' is-large' : ''}`} aria-expanded={large} aria-label={large ? 'Make the picture small' : 'Make the picture large'} onClick={() => setLarge(!large)}>
      <img src={address} alt="" onError={() => setGone(true)} />
    </button>
  );
}

export function StepWhole({ whole, wrong }: { whole?: Whole; wrong?: string }) {
  const door = useContext(StepsDoor);
  if (!whole) return <p className="dt-step-none">{wrong || 'Loading…'}</p>;
  const { pictures, step } = picturesOf(whole);
  const parts = partsOfStep(step);
  if (!parts.length && !pictures) return <p className="dt-step-none">No output</p>;
  return (
    <div className={`dt-step-whole${parts.length > 1 ? ' is-pair' : ''}`}>
      {parts.map((p) => <Block key={p.name} {...p} />)}
      {pictures > 0 && <div className="dt-step-pictures">{Array.from({ length: pictures }, (_, n) => <Picture key={n} address={`${door}${encodeURIComponent(whole.id)}/pictures/${n}`} />)}</div>}
    </div>
  );
}
