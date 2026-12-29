/** The head of a page on a phone, like the Film's: the way back, what this is, one line under it, and "+ Show us". */
import type { ReactNode } from 'react';
import type { Media, State } from '../../shared/types.ts';
import { Bell } from '../bell/Bell.tsx';
import { go, type Route } from '../route.ts';
import { Link } from '../ui/Link.tsx';
import { unreadWords } from '../ui/words.ts';
import { headOf } from './head-of.ts';

/** `side`: what stands at the right in place of "+ Show us". `onScreen`: the version of a shot they look at. */
export function PhoneHead({ film, route, lost, side, onScreen }: { film: State; route: Route; lost: boolean; side?: ReactNode; onScreen?: Media }) {
  const { title, line, to, back } = headOf(film, route, onScreen);
  const under = lost ? 'No connection.' : film.unread.length > 0 ? unreadWords(film.unread) : line;
  /** From a scene's or a shot's page the form starts with that one chosen. */
  const about = route.view === 'scene' || route.view === 'shot' ? route.id : 'film';
  return (
    <header className={`phone-head${back ? ' deeper-page' : ''}`}>
      {back && <button className="back" aria-label="Back" onClick={() => (history.length > 1 ? history.back() : go('/film'))}>‹</button>}
      <div>
        <h1>{title}</h1>
        {under && (to && !lost ? <Link to={to}>{under}</Link> : <p>{under}</p>)}
      </div>
      <Bell />
      {side ?? <Link to={`/words/showed?to=${about}`} className="ref-button" aria-label="Show us something"><em>+</em>{!back && ' Show us'}</Link>}
    </header>
  );
}
