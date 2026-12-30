/**
 * Who and what is at work, in one panel of one size. From the top: what the director does; the makers, each under its
 * department; what runs beside them; what is planned. Each part always stands, also with nothing in it. A row that is
 * pressed opens in its place and says what goes on there right now. All of it scrolls inside.
 */
import { useState, type ReactNode } from 'react';
import type { AtWorkNow, Maker, Runs } from '../../../shared/at-work.ts';
import type { Planned } from '../../../../core/rules/plans.ts';
import { Act } from '../../console/Act.tsx';
import { tipOf } from '../../console/tip/tip.ts';
import { Signal } from '../../console/Badge.tsx';
import { Icon, type IconName } from '../../deck/icons.tsx';
import { live } from '../../director/rows.ts';
import { useOutput } from './useAtWork.ts';
import { lasts, lastWords, nextWords, whoIs, whoseOf } from './work.ts';

interface RowProps { sign?: IconName; letters?: string; name: ReactNode; /** the whole of it, for when it is cut */ told: string; under?: string; at: string; dim?: boolean; stop?: { says: string; go: () => void }; open: boolean; onOpen: () => void; /** what stands under it while it is open */ children: ReactNode }
const Row = ({ sign, letters, name, told, under, at, dim, stop, open, onOpen, children }: RowProps) => (
  <li className={`${dim ? 'is-dim' : ''}${open ? ' is-open' : ''}`}>
    <div className="dt-work-line">
      <button type="button" className="dt-work-open" aria-expanded={open} onClick={onOpen} data-tip={tipOf(told, under || undefined)} data-tip-cut="">
        <i className="dt-work-sign" aria-hidden="true">{sign ? <Icon name={sign} size={18} /> : letters}</i>
        <span><b>{name}</b>{under && <small>{under}</small>}</span>
        <time>{at}</time>
      </button>
      {stop ? <Act sign="no" signSize={14} danger title="Stop" aria-label={stop.says} onClick={stop.go} /> : <i />}
    </div>
    {open && <div className="dt-work-more">{children}</div>}
  </li>
);
const Fact = ({ name, children }: { name: string; children: ReactNode }) => <p><b>{name}</b><span>{children}</span></p>;
function OutputOf({ id }: { id: string }) {
  const output = useOutput(id);
  if (!output?.text) return <Fact name="Output">{output ? 'No output yet' : 'Loading…'}</Fact>;
  return <pre tabIndex={0}>{output.cut ? '...\n' : ''}{output.text}</pre>;
}
function Part({ name, count, none, over, children }: { name: string; count: number; none: string; /** what holds for all of them */ over?: string; children: ReactNode }) {
  return <section><h3>{name}{count > 0 && <small>{count}</small>}</h3>{over && <p className="is-over">{over}</p>}{count ? <ul>{children}</ul> : <p>{none}</p>}</section>;
}

interface Props { doing: string; /** the director works */ works: boolean; since?: number; at: AtWorkNow; names: Record<string, string>; now: number; onStop: (id: string) => void }
export function WorkPanel({ doing, works, since, at, names, now, onStop }: Props) {
  const [open, setOpen] = useState('');
  const row = (id: string) => ({ open: open === id, onOpen: () => setOpen(open === id ? '' : id) });
  const stops = (id: string, what: string) => ({ says: `Stop: ${what}`, go: () => onStop(id) });
  const maker = (m: Maker) => {
    const who = whoIs(m, names);
    return (
      <Row key={m.id} {...row(m.id)} sign={who.sign} letters={who.letters} name={<>{who.name}{who.more > 0 && <em>+{who.more}</em>}</>} told={who.all} under={m.what} at={lasts(m.since, now)} stop={stops(m.id, m.what)}>
        <Fact name="Now">{m.doing ? live(m.doing) : 'Not known yet'}</Fact>
        {who.more > 0 && <Fact name="Teams">{who.all}</Fact>}{m.job && <Fact name="Job">{m.job}</Fact>}
      </Row>
    );
  };
  const runs = (r: Runs) => (
    <Row key={r.id} {...row(r.id)} sign={r.kind === 'card' ? 'cube' : 'command'} name={r.what} told={r.what} under={[whoseOf(r, at.makers, names), r.state === 'waits' && 'queued'].filter(Boolean).join(', ')} at={lasts(r.since, now)} dim={r.state === 'waits'} stop={r.stops ? stops(r.id, r.what) : undefined}>
      {r.output ? <OutputOf id={r.id} /> : <Fact name="Output">None</Fact>}
    </Row>
  );
  const plan = (p: Planned) => (
    <Row key={p.id} {...row(p.id)} sign="clock" name={p.title} told={p.title} under={p.whenWords} at={nextWords(p, now)} dim={p.paused}>
      <Fact name="Task">{p.words}</Fact>{p.last && <Fact name="Last">{lastWords(p, now)}</Fact>}
    </Row>
  );
  return (
    <div className="dt-work">
      <header data-tip={tipOf('Director', doing || undefined)} data-tip-cut="">{works ? <Signal /> : <i className="signal is-out" />}<b>Director</b><span>{doing}</span><time>{works ? lasts(since, now) : ''}</time></header>
      <div className="roll">
        <Part name="Departments" count={at.makers.length} none="None">{at.makers.map(maker)}</Part>
        <Part name="Running" count={at.running.length} none="None">{at.running.map(runs)}</Part>
        <Part name="Scheduled" count={at.planned.length} over={at.plansRest} none="None">{at.planned.map(plan)}</Part>
      </div>
    </div>
  );
}
