/** Library: what is kept, as a plain list. */
import { Icon } from '../deck/icons.tsx';
import { useCounts } from '../desk/useCounts.ts';
import { useHere } from '../things/here.tsx';
import { Link } from '../ui/Link.tsx';
import { SHELVES } from './rows.ts';
import '../styles/library.css';

export function LibraryPage() {
  const news = useCounts().library;
  const loved = useHere().film.hearts.length;
  return (
    <main className="library-page">
      <div className="library-column" data-help="Everything we keep. Press a row to open it.">
        <h1>Library</h1>
        <ul className="library-rows">
          {SHELVES.map((s) => (
            <li key={s.to}>
              <Link to={s.to}>
                <Icon name={s.icon} size={20} />
                <b>{s.name}{s.to === '/words' && !!news && <i className="news">{news === 1 ? '1 new answer' : `${news} new answers`}</i>}
                  {s.to === '/hearts' && !!loved && <small>{loved === 1 ? '1 thing' : `${loved} things`}</small>}</b>
                <span>{s.says}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
