/** Every picture, film and sound of a day, the newest first, with its hour and its shot. Each opens over the grid, which stays as it is. More come as one goes down. */
import { useState } from 'react';
import type { HistoryMedia } from '../../shared/history.ts';
import { Plate } from '../lines/Plate.tsx';
import { hour } from '../ui/format.ts';
import { useRow } from '../things/along.ts';
import { InSight } from '../ui/InSight.tsx';
import { Link } from '../ui/Link.tsx';
import { historyAt, type At } from './address.ts';
import { NothingChosen } from './Choices.tsx';
import { chosen, placeName, soundName } from './words.ts';

const STEP = 60;

export function Media({ day, at }: { day: HistoryMedia; at: At }) {
  const [most, setMost] = useState(STEP);
  const fits = chosen(day.media, at.shot, at.dept).filter((s) => !at.kind || s.kind === at.kind);
  const all = at.tries ? fits : fits.filter((s) => !s.try);
  const tries = fits.filter((s) => s.try).length;
  useRow(all.map((s) => s.path));
  return (
    <div className="hy-room" tabIndex={-1}>
      {!day.media.length && <p className="hy-none">No picture, film or sound is left of this day.</p>}
      {tries > 0 && <Link className="button hy-tries" to={historyAt({ ...at, tries: !at.tries })}>{at.tries ? 'Hide' : 'Show'} the {tries} {tries === 1 ? 'try' : 'tries'}</Link>}
      {day.media.length > 0 && !fits.length && <NothingChosen at={at} />}
      <ul className="hy-grid">
        {all.slice(0, most).map((s) => (
          <li key={s.path} className={s.kind === 'audio' ? 'wide' : undefined}>
            <Plate shot={s} name={s.kind === 'audio' ? soundName(s.path) : undefined} width={360} />
            <small><time>{s.hourless ? '' : hour(s.at ?? s.mtime)}</time><span>{placeName(s.places, day.places)}</span></small>
          </li>
        ))}
      </ul>
      {most < all.length && <InSight key={most} className="hy-on" onSight={() => setMost(most + STEP)}>{null}</InSight>}
    </div>
  );
}
