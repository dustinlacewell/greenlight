import { Link } from '../ui/Link.tsx';

/** An address of an effort that is no longer kept. */
export const NotThere = () => (
  <section className="effort is-absent"><p>There is no effort at this address. It was renamed or taken off the list.</p><Link className="button" to="/">Show all efforts</Link></section>
);
