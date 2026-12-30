/** Every agent of the director in one window: at the side those at work and those lately done, beside them all that the chosen one did. */
import type { Agent } from '../../../shared/agent.ts';
import { Icon } from '../../deck/icons.tsx';
import { useNames } from '../../departments/useNames.ts';
import { useNow } from '../../ui/useNow.ts';
import { Window } from '../../window/Window.tsx';
import { whoIs } from '../panel/work.ts';
import { agentWindow } from './address.ts';
import { AgentView } from './AgentView.tsx';
import { useAgentList } from './useAgents.ts';
import { whenWords } from './words.ts';
import '../../styles/agents.css';

export function AgentsWindow({ onStop }: { onStop: (id: string) => void }) {
  const open = agentWindow.use();
  return open === undefined ? null : <Opened id={open} onStop={onStop} />;
}

function Opened({ id, onStop }: { id: string; onStop: (id: string) => void }) {
  const agents = useAgentList();
  const names = useNames();
  const now = useNow();
  const chosen = agents?.find((a) => a.id === id) ?? agents?.[0];
  const row = (a: Agent) => {
    const who = whoIs(a, names);
    return (
      <li key={a.id}>
        <button type="button" aria-current={a.id === chosen?.id ? 'page' : undefined} onClick={() => agentWindow.show(a.id)} data-tip={a.what} data-tip-cut="">
          <i className="ag-sign" aria-hidden="true">{who.sign ? <Icon name={who.sign} size={17} /> : who.letters}</i>
          <span><b>{a.what}</b><small>{who.name}{who.more > 0 && ` +${who.more}`}</small></span>
          <time>{whenWords(a, now)}</time>
        </button>
      </li>
    );
  };
  const part = (name: string, list: Agent[]) => list.length > 0 && <section><h3>{name}</h3><ul>{list.map(row)}</ul></section>;
  const side = agents && <>{part('Working', agents.filter((a) => a.ended === undefined))}{part('Finished', agents.filter((a) => a.ended !== undefined))}</>;
  return (
    <Window name="Agents" choices="Agents" side={side} className="ag-window" onClose={agentWindow.close}>
      {chosen ? <AgentView key={chosen.id} agent={chosen} names={names} now={now} onStop={onStop} /> : <p className="ag-none">{agents ? 'No agents in the last day' : 'Loading…'}</p>}
    </Window>
  );
}
