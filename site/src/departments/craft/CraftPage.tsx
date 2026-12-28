/** A technique, to be looked at: its picture, what it does to the eye, why and where it fails, and behind one press the whole recipe. */
import { useState } from 'react';
import type { Craft, Page, Shown } from '../../../server/departments/shapes.ts';
import { Plate } from '../../lines/Plate.tsx';
import { useRow } from '../../things/along.ts';
import { hours } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { Mark } from '../../ui/Mark.tsx';
import { Thumb } from '../../ui/Thumb.tsx';
import { addressOf, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';
import { Prose } from '../reading/Prose.tsx';
import { shotOf } from '../shot-of.ts';
import { Title } from '../Title.tsx';
import './craft.css';

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Stage({ of, name }: { of: Shown[]; name: string }) {
  const [at, setAt] = useState(0);
  const on = of[at];
  return (
    <div className="cr-stage">
      <Plate key={on.path} shot={shotOf(on)} name={name} width={1360} />
      {of.length > 1 && (
        <ul className="cr-strip">{of.slice(0, 6).map((p, i) => <li key={p.path}><button type="button" aria-pressed={i === at} aria-label={`Picture ${i + 1} of ${of.length}`} onClick={() => setAt(i)}><Thumb path={p.path} v={p.mtime} width={240} /></button></li>)}</ul>
      )}
    </div>
  );
}

const Beside = ({ of, whose }: { of: Craft['beside']; whose?: Whose }) => (
  <section className="cr-beside">
    <h2>More of their techniques</h2>
    <ul>{of.map((b) => <li key={b.path}><Go to={addressOf(b.path, whose)!} className="fr-card">{b.picture && <Thumb path={b.picture.path} v={b.picture.mtime} width={480} />}<b>{b.title}</b>{b.what && <span>{upper(b.what)}</span>}</Go></li>)}</ul>
  </section>
);

export function CraftPage({ page, craft, whose }: { page: Page; craft: Craft; whose?: Whose }) {
  const [reads, setReads] = useState(false);
  const { pictures, eye, pieces, steps, beside } = craft;
  const used = [...new Map(pictures.flatMap((p) => (p.shot ? [[p.shot.name, p.shot] as const] : []))).values()];
  useRow(pictures.map((p) => p.path));
  return (
    <article className={`cr${pictures.length ? '' : ' bare'}`}>
      {pictures.length > 0 && <Stage of={pictures} name={page.title} />}
      <div className="cr-says">
        <Title says={page.title} />
        {page.what && <p className="cr-what">{upper(page.what)}</p>}
        {(craft.grade || craft.words) && <p className="cr-said">{craft.grade && <Mark grade={craft.grade} said />}{craft.words && <q>{craft.words}</q>}</p>}
        {eye && <div className="cr-eye"><h2>What you see</h2><p>{hours(eye)}</p></div>}
        {used.length > 0 && <p className="cr-used"><small>Made for</small>{used.map((u) => <Link key={u.name} to={u.to}>{u.name}</Link>)}</p>}
      </div>
      {steps && <section className="cr-steps"><h2>{steps.name}</h2><ol>{steps.items.map((s) => <li key={s.name}><b>{s.name}</b><span>{hours(s.says)}</span></li>)}</ol></section>}
      {pieces.length > 0 && <section className="cr-pieces">{pieces.map((p) => <div key={p.name}><h2>{p.name}</h2><p>{hours(p.says)}</p></div>)}</section>}
      <section className="cr-whole">
        <button type="button" aria-expanded={reads} onClick={() => setReads(!reads)}>{reads ? 'Put the recipe away' : 'Read the whole recipe'}</button>
        {reads && <Prose text={page.text} links={page.links ?? {}} whose={whose} ours />}
      </section>
      {beside.length > 0 && <Beside of={beside} whose={whose} />}
    </article>
  );
}
