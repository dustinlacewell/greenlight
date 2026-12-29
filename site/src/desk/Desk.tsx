/** The desk, 800 px and wider: the rail with the places at the left, wide on Home and small elsewhere, and the page beside it. */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { State } from '../../shared/types.ts';
import type { ViewProps } from '../film/view.ts';
import type { Index } from '../film-index.ts';
import type { Route } from '../route.ts';
import type { Seenness } from '../seen.ts';
import type { Steering } from '../steering.ts';
import { NoticesPage } from '../bell/NoticesPage.tsx';
import { CookingPage } from '../cooking/CookingPage.tsx';
import { DirectorPage } from '../director/DirectorPage.tsx';
import { DepartmentsPage } from '../departments/index.ts';
import { ShelfPage } from '../heart/ShelfPage.tsx';
import { HistoryPage } from '../history/HistoryPage.tsx';
import { LibraryPage } from '../library/LibraryPage.tsx';
import { HomePage } from '../home/HomePage.tsx';
import { WorkPage } from '../now/WorkPage.tsx';
import { Toast } from '../shell/Toast.tsx';
import { Rail } from './Rail.tsx';
import { production } from '../production.ts';
import { keysTold } from '../editor/keys.ts';
import { shotKeysTold } from '../shot/page/keys.ts';
import { FilmPage, isShotPage } from './film/FilmPage.tsx';
import { Help } from './Help.tsx';
import { JudgePage } from './judge/JudgePage.tsx';
import { judgeKeysTold } from './judge/keys.ts';
import { placeOf, type Place } from './places.ts';
import { MadeList } from './made/MadeList.tsx';
import { StudioPage } from './studio/StudioPage.tsx';
import { WordsPlace } from './words/WordsPlace.tsx';

interface Props { film: State; index: Index; route: Route; seen: Seenness; steering: Steering; lost: boolean }

/** The page of each place in the table (places.ts), and behind the Library's rows a page of its own each. */
const PAGES: Record<Place, (p: ViewProps) => ReactNode> = {
  home: HomePage, judge: JudgePage, departments: DepartmentsPage, cooking: CookingPage, film: FilmPage, library: LibraryPage, director: DirectorPage,
};
const BEHIND: Partial<Record<Route['view'], (p: ViewProps) => ReactNode>> = { work: WorkPage, days: HistoryPage, day: HistoryPage, words: WordsPlace, studio: StudioPage, made: MadeList, hearts: ShelfPage, notifications: NoticesPage };

export function Desk({ film, index, route, seen, steering, lost }: Props) {
  const place = placeOf(route);
  const [help, setHelp] = useState(false);
  const closeHelp = useCallback(() => setHelp(false), []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === '?' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) setHelp(true);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  const Page = BEHIND[route.view] ?? PAGES[place];
  const atShot = isShotPage(route) && !!index.shot(route.id);
  const atFilm = place === 'film' && ['film', 'scene'].includes(route.view);
  const keys = atFilm ? keysTold : atShot ? shotKeysTold : place === 'judge' ? judgeKeysTold : undefined;
  return (
    <div className={`desk${route.view === 'home' ? ' at-home' : atFilm ? ' at-film' : atShot || place === 'judge' ? ' at-shot' : ''}`}>
      <Rail film={film} place={route.view === 'notifications' ? undefined : place} lost={lost} onHelp={() => setHelp(true)} />
      <main className="desk-page">
        <Page film={film} index={index} route={route} seen={seen} steering={steering} />
      </main>
      {help && <Help onClose={closeHelp} keys={keys?.(production.readonly)} />}
      <Toast steering={steering} />
    </div>
  );
}
