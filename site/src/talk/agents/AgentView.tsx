/** One agent: who it is and how it stands, then either all it did and said, the newest at the foot, or what it was told to do. */
import { useRef, useState } from 'react';
import type { Agent } from '../../../shared/agent.ts';
import { Act } from '../../console/Act.tsx';
import { useFoot } from '../../director/useFoot.ts';
import { Markdown } from '../../ui/Markdown.tsx';
import { Spinner } from '../../ui/Spinner.tsx';
import { runs } from '../steps/between.ts';
import { StepLine } from '../steps/StepLine.tsx';
import { StepsDoor } from '../steps/useWhole.ts';
import { stepsOfAgent, useAgent } from './useAgents.ts';
import { blocksOf, factsOf, type Block } from './words.ts';

const NAMES = { told: 'From the director', report: 'Report', said: undefined };
type Tab = 'activity' | 'brief';

export function AgentView({ agent, names, now, onStop }: { agent: Agent; names: Record<string, string>; now: number; onStop: (id: string) => void }) {
  const [tab, setTab] = useState<Tab>('activity');
  const works = agent.ended === undefined;
  const { got: page, failed } = useAgent(agent.id, !works);
  const [box, inner] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const { away, toFoot, letGo } = useFoot(box, inner);
  const chosen = (one: Tab) => ({ on: tab === one, onClick: () => { setTab(one); if (one === 'brief') { letGo(); box.current!.scrollTop = 0; } else requestAnimationFrame(toFoot); } });
  const block = (b: Block) => (b.is === 'steps'
    ? <div key={b.key} className="dt-steps is-open"><ol>{b.steps.map((s) => <StepLine key={s.id} step={s} live={works} onOpen={letGo} />)}</ol></div>
    : <article key={b.key} className={`ag-words is-${b.is}`}>{NAMES[b.is] && <h4>{NAMES[b.is]}</h4>}<Markdown text={b.text} /></article>);
  const waits = works && page && !page.items.some((i) => i.is === 'step' && runs(i.step));
  return (
    <section className="ag-view" aria-label={agent.what}>
      <header>
        <div><h3>{agent.what}</h3><p>{factsOf(page ? { ...page, agent } : { agent, brief: '', items: [], cut: false }, names, now).map((f) => <span key={f}>{f}</span>)}</p></div>
        <Act {...chosen('activity')}>Activity</Act>
        <Act {...chosen('brief')}>Brief</Act>
        <Act sign="stop" signSize={15} danger title="Stop" aria-label={`Stop: ${agent.what}`} disabled={!works} onClick={() => onStop(agent.id)} />
      </header>
      <div ref={box} className="ag-body roll">
        <div ref={inner} className="ag-in">
          {!page ? <p className="ag-none">{failed ?? 'Loading…'}</p>
            : tab === 'brief' ? <article className="ag-words"><Markdown text={page.brief || 'Not known any more.'} /></article>
              : (
                <StepsDoor.Provider value={stepsOfAgent(agent.id)}>
                  {page.cut && <p className="ag-cut">Older activity is not shown</p>}
                  {blocksOf(page.items).map(block)}
                  {waits && <p className="ag-now"><Spinner />Thinking</p>}
                </StepsDoor.Provider>
              )}
        </div>
      </div>
      {away && tab === 'activity' && <Act sign="down" className="ag-newest" title="Jump to latest" onClick={toFoot} />}
    </section>
  );
}
