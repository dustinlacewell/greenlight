/** "What it is made with": the elements there are, to be ticked. */
import { useState } from 'react';
import type { Index, Versioned } from '../film-index.ts';
import type { Steering } from '../steering.ts';

interface Props { index: Index; made: Versioned; steering: Steering; onDone: () => void }

export function MadeWith({ index, made, steering, onDone }: Props) {
  const [ticked, setTicked] = useState(() => index.madeWith(made).map((e) => e.id));
  const others = index.elements.filter((e) => e.id !== made.id).sort((a, b) => a.name.localeCompare(b.name));
  const tick = (id: string, on: boolean) => setTicked((was) => (on ? [...was, id] : was.filter((x) => x !== id)));
  return (
    <form className="sp-made-with" aria-label="What it is made with" onKeyDown={(e) => { if (e.key === 'Escape') onDone(); }}
      onSubmit={async (e) => { e.preventDefault(); if (await steering.apply({ op: 'uses', id: made.id, elements: ticked })) onDone(); }}>
      <ul>{others.map((o) => <li key={o.id}><label><input type="checkbox" checked={ticked.includes(o.id)} onChange={(e) => tick(o.id, e.target.checked)} />{o.name}</label></li>)}</ul>
      <footer><button type="button" onClick={onDone}>Cancel</button><button className="primary">Save</button></footer>
    </form>
  );
}
