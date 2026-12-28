/** What came off the card today: the pictures and films, newest first. Work that made none stands behind a button of its own. */
import { useState } from 'react';
import type { CameOut } from '../../shared/effort.ts';
import { CameRow } from './CameRow.tsx';
import { byPicture } from './words.ts';

const FIRST = 12;

export function Came({ came, nameOf }: { came: CameOut[]; nameOf: (effort?: string) => string | undefined }) {
  const [all, setAll] = useState(false);
  const [bare, setBare] = useState(false);
  const { shown, without } = byPicture(came);
  const rows = (list: CameOut[]) => <ul className="card-rows">{list.map((r) => <CameRow key={r.key} row={r} name={nameOf(r.effort)} />)}</ul>;
  return (
    <section data-help="What the card finished today, newest first.">
      <h2>Came out today{shown.length > 0 && <i>{shown.length}</i>}</h2>
      {shown.length ? rows(all ? shown : shown.slice(0, FIRST)) : <p className="nothing-yet">{without.length ? 'No picture has come out yet today.' : 'Nothing has come out yet today.'}</p>}
      {!all && shown.length > FIRST && <button type="button" className="card-all" onClick={() => setAll(true)}>Show all {shown.length}</button>}
      {without.length > 0 && (bare ? rows(without) : <button type="button" className="card-all" title="Speed tests, measurements and other work that made no picture" onClick={() => setBare(true)}>Show {without.length} without a picture</button>)}
    </section>
  );
}
