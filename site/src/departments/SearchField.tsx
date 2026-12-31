/** Words sought in all of a department, or in everything. What is typed stands in the address, so that Back returns to what was found. */
import { useEffect, useRef, useState } from 'react';
import { address, go } from '../route.ts';
import { searchAt } from './address.ts';

const PAUSE = 130;
/** The field goes on in another place when the first letter leads to another page: the hand stays in it. */
let handedOn = false;

export function SearchField({ dept, words, label, rests }: { dept?: string; words: string; label: string; /** where it leads when it is empty again */ rests?: string }) {
  const [typed, setTyped] = useState(words);
  const field = useRef<HTMLInputElement>(null);
  const due = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { setTyped((t) => (t.trim() === words ? t : words)); }, [words]);
  useEffect(() => {
    if (handedOn) field.current?.focus();
    handedOn = false;
    return () => clearTimeout(due.current);
  }, []);
  const ask = (next: string) => {
    clearTimeout(due.current);
    const to = next.trim() || !rests ? searchAt(next.trim(), dept) : rests;
    if (to === address()) return;
    handedOn = document.activeElement === field.current && !(dept ? address().startsWith(searchAt('', dept)) : /^\/departments\/?(\?|$)/.test(address()));
    // Each letter is another address, and only the first of them a step for Back.
    go(to, /[?&]q=/.test(address()), history.state);
    // Where the field itself stays, nothing is handed on.
    setTimeout(() => { if (field.current) handedOn = false; });
  };
  return (
    <form className="dp-search" role="search" onSubmit={(e) => { e.preventDefault(); ask(typed); (e.currentTarget.elements[0] as HTMLElement).blur(); }}>
      <input ref={field} type="search" name="words" aria-label={label} placeholder={label} value={typed} autoComplete="off" enterKeyHint="search" onChange={(e) => {
        const next = e.target.value;
        setTyped(next);
        clearTimeout(due.current);
        due.current = setTimeout(() => ask(next), PAUSE);
      }} />
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.3 15.3L20 20" /></svg>
    </form>
  );
}
