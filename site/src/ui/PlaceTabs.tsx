/**
 * The pages of a place, as tabs at its top: the same kind in every place. All names are in sight at once: at the desk
 * in one row, on a phone as cells of one size, three in a row at most.
 */
import type { CSSProperties } from 'react';
import type { PageRow } from '../desk/places.ts';
import { Link } from './Link.tsx';
import '../styles/place-tabs.css';

export const PlaceTabs = ({ pages, on }: { pages: PageRow[]; on: string }) => (
  <nav className="place-tabs" aria-label="Pages of this place" style={{ '--pages': pages.length, '--row': Math.min(pages.length, 3) } as CSSProperties}>
    {pages.map(({ id, to, name }) => (
      <Link key={id} to={to} className={id === on ? 'on' : ''} aria-current={id === on ? 'page' : undefined}><b>{name}</b></Link>
    ))}
  </nav>
);
