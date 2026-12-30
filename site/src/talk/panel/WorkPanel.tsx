/**
 * Who and what is at work, in one panel of one size. From the top: what the director does; the makers, each under its
 * department; what runs beside them; what is planned. Each part always stands, also with nothing in it. It scrolls inside.
 */
import type { ReactNode } from 'react';
import type { AtWorkNow, Maker, Planned, Runs } from '../../../shared/at-work.ts';
import { Key } from '../../console/Key.tsx';
import { Signal } from '../../console/Badge.tsx';
import { Icon, type IconName } from '../../deck/icons.tsx';
import { tipOf } from '../../console/tip/tip.ts';
import { lasts, nextWords, whoIs } from './work.ts';

interface RowProps { sign?: IconName; letters?: string; name: ReactNode; under: string; at: string; tip?: string; dim?: boolean; stop?: { says: string; go: () => void } }
const Row = ({ sign, letters, name, under, at, tip, dim, stop }: RowProps) => (
  <li className={dim ? 'is-dim' : ''}>
    <i className="dt-work-sign" aria-hidden="true">{sign ? <Icon name={sign} size={18} /> : letters}</i>
    <span data-tip={tip}><b>{name}</b><small>{under}</small></span>
    <time>{at}</time>
    {stop ? <Key sign="no" signSize={11} kind="danger" title="Stop it" aria-label={stop.says} onClick={stop.go} /> : <i />}
  </li>
);
function Part({ name, count, none, children }: { name: string; count: number; none: string; children: ReactNode }) {
  return <section><h3>{name}{count > 0 && <small>{count}</small>}</h3>{count ? <ul>{children}</ul> : <p>{none}</p>}</section>;
}

interface Props { doing: string; /** the director works */ works: boolean; since?: number; at: AtWorkNow; names: Record<string, string>; now: number; onStop: (id: string) => void }
export function WorkPanel({ doing, works, since, at, names, now, onStop }: Props) {
  const maker = (m: Maker) => {
    const who = whoIs(m, names);
    return <Row key={m.id} sign={who.sign} letters={who.letters} name={<>{who.name}{who.more > 0 && <em>and {who.more} more</em>}</>} under={m.what} at={lasts(m.since, now)}
      tip={tipOf(m.what, who.more ? ['For', who.all] : undefined, m.doing ? ['Now', m.doing] : undefined, m.job ? ['Job', m.job] : undefined)} stop={{ says: `Stop: ${m.what}`, go: () => onStop(m.id) }} />;
  };
  const runs = (r: Runs) => <Row key={r.id} sign={r.kind === 'card' ? 'cube' : 'command'} name={r.what} under={r.state === 'waits' ? `${r.whoseWords}, waits for the card` : r.whoseWords} at={lasts(r.since, now)} tip={r.what} dim={r.state === 'waits'} stop={r.stops ? { says: `Stop: ${r.what}`, go: () => onStop(r.id) } : undefined} />;
  const plan = (p: Planned) => <Row key={p.id} sign="clock" name={p.title} under={p.whenWords} at={nextWords(p, now)} tip={`${p.title}\n${p.words}`} dim={p.paused} />;
  return (
    <div className="dt-work">
      <header>{works ? <Signal /> : <i className="signal is-out" />}<b>Director</b><span>{doing}</span><time>{works ? lasts(since, now) : ''}</time></header>
      <div className="roll">
        <Part name="Makers" count={at.makers.length} none="No maker is at work">{at.makers.map(maker)}</Part>
        <Part name="Running" count={at.running.length} none="Nothing runs beside them">{at.running.map(runs)}</Part>
        <Part name="Planned" count={at.planned.length} none="Nothing is planned. Tell the director what should happen, and when">{at.planned.map(plan)}</Part>
        {at.plansRest && at.planned.length > 0 && <p className="dt-work-rest">{at.plansRest}</p>}
      </div>
    </div>
  );
}
