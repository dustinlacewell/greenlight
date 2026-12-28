/** What the departments learned from the work on a shot, and what changed because of it. It stands above the talk. */
import { DIR } from '../../../shared/folders.ts';
import { useState } from 'react';
import type { Changed, LearnedBy, LookedBack } from '../../../shared/history.ts';
import type { StudioPageText } from '../../../shared/types.ts';
import { addressOf, roomAt } from '../../departments/address.ts';
import { hours, when } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { Markdown } from '../../ui/Markdown.tsx';
import { useAsked } from '../../ui/useAsked.ts';

/** So many departments stand open; the rest waits for a press. */
const OPEN = 3;

function Row({ c, dept }: { c: Changed; dept?: string }) {
  const to = c.page && addressOf(c.page, c.page.startsWith(`${DIR.areas}/`) && dept ? { id: dept, digs: [] } : undefined);
  const says = <><b>{c.name}</b>{c.does && <span>{hours(c.does)}</span>}</>;
  return <li>{to ? <Link to={to}>{says}</Link> : <div>{says}<small>{c.path}</small></div>}</li>;
}

function Whole({ path }: { path: string }) {
  const { got, lost, none } = useAsked<StudioPageText>(`/api/studio/page?path=${encodeURIComponent(path)}`);
  if (!got) return <p className="tk-when">{lost || none ? 'The page can’t be read just now.' : 'Reading…'}</p>;
  return <div className="tk-back"><Markdown text={hours(got.text).replace(/^(\s*)- \[[ x]\] /gim, '$1- ')} /></div>;
}

function Back({ back, dept }: { back: LookedBack; dept?: string }) {
  const [whole, setWhole] = useState(false);
  return (
    <>
      <p>{hours(back.said)}</p>
      {back.changed.length > 0 && (
        <>
          <h4>Changed because of it:</h4>
          <ul className="tk-changed">{back.changed.map((c) => <Row key={c.path} c={c} dept={dept} />)}</ul>
        </>
      )}
      <button type="button" className="tk-press" aria-expanded={whole} onClick={() => setWhole(!whole)}>{whole ? 'Fold the look-back' : 'Whole look-back'}</button>
      {whole && <Whole path={back.path} />}
    </>
  );
}

function Department({ by: { who, dept, backs } }: { by: LearnedBy }) {
  const [all, setAll] = useState(false);
  const [first, ...earlier] = backs;
  return (
    <li>
      <header><b>{dept ? <Link to={roomAt(dept)}>{who}</Link> : who}</b><time>{when(first.ts)}</time></header>
      <Back back={first} dept={dept} />
      {earlier.length > 0 && !all && <button type="button" className="tk-press" onClick={() => setAll(true)}>Earlier from {who}</button>}
      {all && earlier.map((b) => <section key={b.path}><time>{when(b.ts)}</time><Back back={b} dept={dept} /></section>)}
    </li>
  );
}

export function Learned({ by }: { by: LearnedBy[] }) {
  const [all, setAll] = useState(false);
  const rest = by.length - OPEN;
  return (
    <>
      <section className="tk-learned">
        <h3>What the team learned</h3>
        <p className="tk-when">From the work on this shot</p>
        <ol>{(all ? by : by.slice(0, OPEN)).map((b) => <Department key={b.who} by={b} />)}</ol>
        {rest > 0 && !all && <button type="button" className="tk-more" onClick={() => setAll(true)}>Show {rest} more</button>}
      </section>
      <h3 className="tk-title">The talk</h3>
    </>
  );
}
