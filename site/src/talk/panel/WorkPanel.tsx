/**
 * Who and what is at work, in one panel of one size. From the top: what the director does; the makers, each under its
 * department; what runs beside them; what is planned. Each part always stands, also with nothing in it. A maker that is
 * pressed opens in the window of the agents; every other row opens in its place. All of it scrolls inside.
 */
import { useState, type ReactNode } from 'react';
import type { AtWorkNow, Maker, Runs } from '../../../shared/at-work.ts';
import type { Planned } from '../../../../core/rules/plans.ts';
import { Act } from '../../console/Act.tsx';
import { tipOf } from '../../console/tip/tip.ts';
import { Signal } from '../../console/Badge.tsx';
import { Icon, type IconName } from '../../deck/icons.tsx';
import { WhoSign } from '../../departments/WhoSign.tsx';
import { FIRST } from '../agents/address.ts';
import { useOutput } from './useAtWork.ts';
import { lasts, lastWords, nextWords, whoIs, whoseOf } from './work.ts';

interface RowProps { sign: ReactNode; name: ReactNode; /** the whole of it, for when it is cut */ told: string; under?: string; at: string; dim?: boolean; stop?: { says: string; go: () => void }; /** missing: it opens elsewhere */ open?: boolean; onOpen: () => void; /** what stands under it while it is open */ children?: ReactNode }
const Row = ({ sign, name, told, under, at, dim, stop, open, onOpen, children }: RowProps) => (
  <li className={`${dim ? 'is-dim' : ''}${open ? ' is-open' : ''}`}>
    <div className="dt-work-line">
      <button type="button" className="dt-work-open" aria-expanded={open} aria-haspopup={open === undefined ? 'dialog' : undefined} onClick={onOpen} data-tip={tipOf(told, under || undefined)} data-tip-cut="">
        <i className="dt-work-sign" aria-hidden="true">{sign}</i>
        <span><b>{name}</b>{under && <small>{under}</small>}</span>
        <time>{at}</time>
      </button>
      {stop ? <Act sign="no" signSize={14} danger title="Stop" aria-label={stop.says} onClick={stop.go} /> : <i />}
    </div>
    {open && <div className="dt-work-more">{children}</div>}
  </li>
);
const signed = (name: IconName) => <Icon name={name} size={18} />;
const Fact = ({ name, children }: { name: string; children: ReactNode }) => <p><b>{name}</b><span>{children}</span></p>;
function OutputOf({ id }: { id: string }) {
  const output = useOutput(id);
  if (!output?.text) return <Fact name="Output">{output ? 'No output yet' : 'Loading…'}</Fact>;
  return <pre tabIndex={0}>{output.cut ? '...\n' : ''}{output.text}</pre>;
}
function Part({ name, count, none, over, all, children }: { name: string; count: number; none: string; /** the way to more of them */ all?: ReactNode; /** what holds for all of them */ over?: string; children: ReactNode }) {
  return <section><h3>{name}{count > 0 && <small>{count}</small>}{all}</h3>{over && <p className="is-over">{over}</p>}{count ? <ul>{children}</ul> : <p>{none}</p>}</section>;
}

interface Props { doing: string; /** the director works */ works: boolean; since?: number; at: AtWorkNow; names: Record<string, string>; now: number; onStop: (id: string) => void; /** the window of the agents, at this one */ onAgent: (id: string) => void }
export function WorkPanel({ doing, works, since, at, names, now, onStop, onAgent }: Props) {
  const [open, setOpen] = useState('');
  const row = (id: string) => ({ open: open === id, onOpen: () => setOpen(open === id ? '' : id) });
  const stops = (id: string, what: string) => ({ says: `Stop: ${what}`, go: () => onStop(id) });
  const maker = (m: Maker) => {
    const who = whoIs(m, names);
    return (
      <Row key={m.id} onOpen={() => onAgent(m.id)} sign={<WhoSign who={who} size={18} />} name={<>{who.name}{who.more > 0 && <em>+{who.more}</em>}</>} told={m.did ? `${who.all}: ${m.what}` : who.all} under={m.did ?? m.what} at={lasts(m.since, now)} stop={stops(m.id, m.what)} />
    );
  };
  const runs = (r: Runs) => (
    <Row key={r.id} {...row(r.id)} sign={signed(r.kind === 'card' ? 'cube' : 'command')} name={r.what} told={r.what} under={[whoseOf(r, at.makers, names), r.state === 'waits' && 'queued'].filter(Boolean).join(', ')} at={lasts(r.since, now)} dim={r.state === 'waits'} stop={r.stops ? stops(r.id, r.what) : undefined}>
      {r.output ? <OutputOf id={r.id} /> : <Fact name="Output">None</Fact>}
    </Row>
  );
  const plan = (p: Planned) => (
    <Row key={p.id} {...row(p.id)} sign={signed('clock')} name={p.title} told={p.title} under={p.whenWords} at={nextWords(p, now)} dim={p.paused}>
      <Fact name="Task">{p.words}</Fact>{p.last && <Fact name="Last">{lastWords(p, now)}</Fact>}
    </Row>
  );
  return (
    <div className="dt-work">
      <header data-tip={tipOf('Director', doing || undefined)} data-tip-cut="">{works ? <Signal /> : <i className="signal is-out" />}<b>Director</b><span>{doing}</span><time>{works ? lasts(since, now) : ''}</time></header>
      <div className="roll">
        <Part name="Departments" count={at.makers.length} none="None" all={<Act className="dt-work-all" aria-haspopup="dialog" onClick={() => onAgent(FIRST)}>Show all</Act>}>{at.makers.map(maker)}</Part>
        <Part name="Running" count={at.running.length} none="None">{at.running.map(runs)}</Part>
        <Part name="Scheduled" count={at.planned.length} over={at.plansRest} none="None">{at.planned.map(plan)}</Part>
      </div>
    </div>
  );
}
