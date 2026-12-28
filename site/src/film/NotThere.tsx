/** An address that names nothing in the film, say an old link. */
import { Link } from '../ui/Link.tsx';

export function NotThere({ scene }: { scene: boolean }) {
  return (
    <div className="page">
      <header className="head">
        <h1>{scene ? 'There is no such scene' : 'This is not in the film'}</h1>
        <p className="sum">It may have been renamed or taken out.</p>
      </header>
      <Link className="button" to="/film">The whole film</Link>
    </div>
  );
}
