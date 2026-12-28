/** The head of a page on a phone, like the Film's: the way back, what this is, one line under it, and "+ Show us". */
import { production } from '../production.ts';
import type { ReactNode } from 'react';
import { headLength } from '../../shared/length.ts';
import type { Media, State } from '../../shared/types.ts';
import { go, type Route } from '../route.ts';
import { length } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { unreadWords } from '../ui/words.ts';

interface Named { title: string; line?: string; to?: string; back: boolean }

/** A shot is named with its scene and the length of the film on screen, a scene with its length. Pure. */
export function headOf(film: State, route: Route, onScreen?: Media): Named {
  const scenes = film.sections.flatMap((s) => s.scenes);
  const scene = scenes.find((c) => c.id === route.id);
  if (route.view === 'scene' && scene) return { title: scene.name, line: length(scene.seconds), back: true };
  const home = scenes.find((c) => c.shots.some((s) => s.id === route.id));
  const shot = home?.shots.find((s) => s.id === route.id);
  if (home && shot) return { title: shot.name, line: [home.name, headLength(shot, onScreen)].filter(Boolean).join(' · '), to: `/scene/${encodeURIComponent(home.id)}`, back: true };
  return { title: film.sections.find((s) => s.id === route.id)?.name ?? (film.title || production.name), back: true };
}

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
      {side ?? <Link to={`/words/showed?to=${about}`} className="ref-button" aria-label="Show us something"><em>+</em>{!back && ' Show us'}</Link>}
    </header>
  );
}
