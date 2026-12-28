/**
 * A list of theirs and the form that adds to it. At the desk the form stands beside the list. On a phone one button at
 * the foot opens it over the list; it has an address (`?to=film`), so that a shot's page can lead to it and back closes it.
 */
import { useEffect, type ReactNode } from 'react';
import type { State } from '../../../shared/types.ts';
import { Icon } from '../../deck/icons.tsx';
import type { Index } from '../../film-index.ts';
import { go, type Route } from '../../route.ts';
import { Link } from '../../ui/Link.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { usePhone } from '../../ui/useNarrow.ts';
import { SayForm, type First } from './SayForm.tsx';

interface Props { film: State; index: Index; route: Route; at: string; name: string; help: string; first: First; children: ReactNode }

function Sheet({ name, onClose, children }: { name: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [onClose]);
  return (
    <section className="say-sheet" role="dialog" aria-label={name}>
      <header><h1>{name}</h1><button onClick={onClose}>Close</button></header>
      {children}
    </section>
  );
}

export function WithForm({ film, index, route, at, name, help, first, children }: Props) {
  const phone = usePhone();
  const to = route.query.get('to') ?? 'film';
  const start = index.scene(to) || index.shot(to) ? to : 'film';
  const asked = route.query.has('to');
  const form = <SayForm key={`${at}:${start}`} film={film} index={index} start={start} asked={asked} first={first} />;
  if (!phone) return <div className="page-words">{children}<Panel name={name} icon="send" className="say-panel" help={help}>{form}</Panel></div>;
  return (
    <div className="words-phone">
      {children}
      <Link className="say-open" to={`${at}?to=film`}><Icon name="send" size={20} />{name}</Link>
      {asked && <Sheet name={name} onClose={() => (history.length > 1 ? history.back() : go(at, true))}>{form}</Sheet>}
    </div>
  );
}
