/** One agent: who it is and how it stands, and under it its talk with the director, in the form of the director's own: what it was told on the right, what it says on the left, its steps between, the newest at the foot. */
import { useRef } from 'react';
import type { Agent } from '../../../shared/agent.ts';
import { Act } from '../../console/Act.tsx';
import { live } from '../../director/rows.ts';
import { useFoot } from '../../director/useFoot.ts';
import { hour } from '../../ui/format.ts';
import { Markdown } from '../../ui/Markdown.tsx';
import { Spinner } from '../../ui/Spinner.tsx';
import { StepBox } from '../steps/StepBox.tsx';
import { StepsDoor } from '../steps/useWhole.ts';
import { stepsOfAgent, useAgent } from './useAgents.ts';
import { factsOf, talkOf, type Block, type Speech } from './words.ts';

const Words = ({ of: { mine, text, at, ends, goesOn } }: { of: Speech }) => (
  <article className={`dt-msg${mine ? ' mine' : ''}${goesOn ? ' dt-goes-on' : ''}`}>
    <div className="dt-bubble"><Markdown own text={text} /></div>
    {ends && at !== undefined && <time className="dt-msg-time">{hour(at)}</time>}
  </article>
);

/** Between two steps it thinks. */
const THINKS = 'Thinking';

export function AgentView({ agent, names, now, onStop }: { agent: Agent; names: Record<string, string>; now: number; onStop: (id: string) => void }) {
  const works = agent.ended === undefined;
  const { got: page, failed } = useAgent(agent.id, !works);
  const [box, inner] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const { away, toFoot, letGo } = useFoot(box, inner);
  const talk = page ? talkOf(page) : [];
  const last = talk.at(-1);
  const doing = agent.doing ? live(agent.doing) : THINKS;
  const block = (b: Block) => {
    if (b.is === 'steps') return <StepBox key={b.key} steps={b.steps} now={works && b === last ? THINKS : undefined} onOpen={letGo} />;
    return b.is === 'cut' ? <p key={b.key} className="dt-talk-note">Older activity is not shown</p> : <Words key={b.key} of={b} />;
  };
  return (
    <section className="ag-view" aria-label={agent.what}>
      <header>
        <div><h3>{agent.what}</h3><p>{factsOf({ ...page, agent }, names, now).map((f) => <span key={f}>{f}</span>)}</p></div>
        <Act sign="stop" signSize={15} danger title="Stop" aria-label={`Stop: ${agent.what}`} disabled={!works} onClick={() => onStop(agent.id)} />
      </header>
      <div className="dt-talk-region">
        <div ref={box} className="dt-talk-scroll" tabIndex={0} aria-label="Transcript">
          <div ref={inner} className="dt-talk-column">
            {!page && <p className="dt-talk-note">{failed ?? 'Loading…'}</p>}
            <StepsDoor value={stepsOfAgent(agent.id)}>{talk.map(block)}</StepsDoor>
            {works && page && last?.is !== 'steps' && <p className="dt-talk-busy"><Spinner /><span>{doing}</span></p>}
          </div>
        </div>
        {away && <Act sign="down" className="ag-newest" title="Jump to latest" onClick={toFoot} />}
      </div>
    </section>
  );
}
