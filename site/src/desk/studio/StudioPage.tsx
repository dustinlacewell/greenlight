/** What the whole crew shares: what we own, and all talks, as tabs of their own. */
import { useEffect } from 'react';
import type { ViewProps } from '../../film/FilmView.tsx';
import { go } from '../../route.ts';
import { PlaceTabs } from '../../ui/PlaceTabs.tsx';
import { pageOf, PARTS } from '../places.ts';
import { upFrom } from './address.ts';
import { OwnedPage } from './OwnedPage.tsx';
import { TalksPage } from './TalksPage.tsx';

/** Esc goes one step back inside the studio before the desk's own Esc leaves it. */
function useStepBack(id: string, query: URLSearchParams) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.lightbox, .help') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      const to = upFrom(id, query);
      if (!to) return;
      e.stopImmediatePropagation();
      go(to);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [id, query]);
}

export function StudioPage({ film, route }: ViewProps) {
  const { id, query } = route;
  useStepBack(id, query);
  return (
    <div className="studio">
      <PlaceTabs pages={PARTS.studio} on={pageOf(route)?.id ?? 'talks'} marks={{}} />
      {id === 'owned' ? <OwnedPage query={query} stamp={film} />
        : <TalksPage query={query} stamp={film} />}
    </div>
  );
}
