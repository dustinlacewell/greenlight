/** At the top of the right column: where the thing belongs, what is asked of it, and what the crew wrote with it. */
import type { State } from '../../../shared/types.ts';
import { Dots, folderRow } from '../../room/Dots.tsx';
import { LongLine } from '../../room/LongLine.tsx';
import type { Steering } from '../../steering.ts';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { Link } from '../../ui/Link.tsx';
import { BetLine } from '../bet/BetLine.tsx';
import type { Shown } from './shown.ts';

interface Props { film: State; shown: Shown; ask: string; /** the choice in front */ bet?: { shot: string; ts: number }; steering: Steering }

export function Head({ film, shown: { name, to, scene, note, screen }, ask, bet, steering }: Props) {
  const file = screen?.media.path;
  // A film that belongs to no shot and no scene has its talk nowhere else.
  const rows = [...(file && !to ? [{ text: 'Everything said about it', do: () => open(fileThing(file)) }] : []), ...folderRow(file, steering)];
  return (
    <header>
      {scene && <Link className="sp-up" to={scene.to}>{scene.name}</Link>}
      <div className="sp-name"><h1>{to ? <Link to={to}>{name}</Link> : name}</h1><Dots rows={rows} /></div>
      <h2 className="jd-ask">{ask}</h2>
      {note && <LongLine key={note} line={note} />}
      <BetLine film={film} at={bet} />
    </header>
  );
}
