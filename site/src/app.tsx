/** Which page stands: the desk's places, or the phone's own pages. */
import { production } from './production.ts';
import { useEffect, useMemo } from 'react';
import { standsAlone } from '../shared/early.ts';
import type { State } from '../shared/types.ts';
import { useFilm } from './api.ts';
import { ChoosePage } from './choose/ChoosePage.tsx';
import { BetLine } from './desk/bet/BetLine.tsx';
import { answered, box, useBox, useSending, wanted } from './deck/box.ts';
import { cardsOf, inTurn } from './deck/cards.ts';
import { Deck } from './deck/Deck.tsx';
import { GoOn } from './deck/GoOn.tsx';
import { Loading } from './deck/Loading.tsx';
import { Tabs } from './deck/Tabs.tsx';
import { Desk } from './desk/Desk.tsx';
import { StudioPage } from './desk/studio/StudioPage.tsx';
import { PlayMade } from './desk/play/PlayMade.tsx';
import { StrangerPage } from './desk/stranger/StrangerPage.tsx';
import { pageOf, placeOf, placeRow } from './desk/places.ts';
import { WordsPlace } from './desk/words/WordsPlace.tsx';
import { MadeList } from './desk/made/MadeList.tsx';
import { NoticesPage } from './bell/NoticesPage.tsx';
import { CookingPage } from './cooking/CookingPage.tsx';
import { DirectorPage } from './director/DirectorPage.tsx';
import { DepartmentsPage } from './departments/index.ts';
import { HeartKey } from './heart/HeartKey.tsx';
import { ShelfPage } from './heart/ShelfPage.tsx';
import { HistoryPage } from './history/HistoryPage.tsx';
import { LibraryPage } from './library/LibraryPage.tsx';
import { HomePage } from './home/HomePage.tsx';
import { WorkPage } from './now/WorkPage.tsx';
import { indexOf } from './film-index.ts';
import { NO_FILM } from './no-film.ts';
import { useKeys } from './keys.ts';
import { useRenewal } from './renew.ts';
import { go, useRoute } from './route.ts';
import { useSeen } from './seen.ts';
import { useSteering } from './steering.ts';
import { HereProvider, type Here } from './things/here.tsx';
import { Opened } from './things/Opened.tsx';
import { PlayPage } from './play/PlayPage.tsx';
import { KeySheet } from './shell/KeySheet.tsx';
import { Toast } from './shell/Toast.tsx';
import { PhoneHead } from './shell/PhoneHead.tsx';
import { PlacePhone } from './shell/PlacePhone.tsx';
import { FilmEditor } from './editor/FilmEditor.tsx';
import { keysTold } from './editor/keys.ts';
import { NotThere } from './film/NotThere.tsx';
import { Compare } from './shot/Compare.tsx';
import { shotKeysTold } from './shot/page/keys.ts';
import { ShotPage } from './shot/page/ShotPage.tsx';
import { Table } from './ui/table/Table.tsx';
import { usePhone } from './ui/useNarrow.ts';

/** The page, and the thing that is opened over it: both have the same film and the same way back. */
function Site({ film, lost }: { film: State; lost: boolean }) {
  const index = useMemo(() => indexOf(film), [film]);
  const steering = useSteering();
  const here = { film, index, steering };
  return <HereProvider value={here}><Table /><Page {...here} lost={lost} /><Opened /><HeartKey /></HereProvider>;
}

function Page({ film, index, steering, lost }: Here & { lost: boolean }) {
  const route = useRoute();
  const ofAThing = ['shot', 'scene', 'compare'].includes(route.view);
  const open = ofAThing ? route.id : 'film';
  const seen = useSeen(film, index, open);
  const phone = usePhone();
  useBox();
  const waiting = inTurn(cardsOf(film, index), new Set([...answered, ...box.cards()]), []).length;
  useEffect(() => {
    const where = pageOf(route)?.name ?? placeRow(placeOf(route)).name;
    const what = route.view === 'play' ? 'The film so far' : ofAThing ? index.nameOf(route.id) : where;
    document.title = `${waiting ? `(${waiting}) ` : ''}${what} · ${production.name}`;
  }, [route.view, route.id, waiting, ofAThing, index, film.title]);
  useKeys(route, index, steering.undo);
  // On a phone a choice that waits is judged on its card in Judge: the address leads there.
  const asked = phone && route.view === 'choose' ? cardsOf(film, index).find((c) => c.type === 'choice' && c.thing === route.id)?.key : undefined;
  useEffect(() => {
    if (!asked) return;
    wanted.card = asked;
    go('/judge', true);
  }, [asked]);
  if (asked) return null;
  if (route.view === 'play') return <PlayPage film={film} index={index} />;
  if (phone && route.view === 'judge') return <div className="deck-app"><BetLine film={film} slip idle={!waiting} /><Deck film={film} index={index} lost={lost} /></div>;
  // 800 px and wider, and not a phone on its side: the desk.
  if (!phone) return <Desk film={film} index={index} route={route} seen={seen} steering={steering} lost={lost} />;
  if (route.view === 'home') return <PlacePhone on="home" days><HomePage route={route} /><Toast steering={steering} /></PlacePhone>;
  if (route.view === 'work') return <><WorkPage route={route} /><Toast steering={steering} /></>;
  if (route.view === 'departments') return <PlacePhone on="departments"><DepartmentsPage /><Toast steering={steering} /></PlacePhone>;
  if (route.view === 'day' || route.view === 'days') return <PlacePhone on="home"><HistoryPage route={route} /><Toast steering={steering} /></PlacePhone>;
  if (route.view === 'cooking') return <PlacePhone on="cooking"><CookingPage /></PlacePhone>;
  if (route.view === 'library') return <PlacePhone on="library"><LibraryPage /></PlacePhone>;
  if (route.view === 'director') return <PlacePhone on="director"><DirectorPage route={route} /></PlacePhone>;
  if (route.view === 'studio') return <PlacePhone on="library"><StudioPage film={film} index={index} route={route} seen={seen} steering={steering} /></PlacePhone>;
  if (route.view === 'words') return <PlacePhone on="library"><WordsPlace film={film} index={index} route={route} steering={steering} /></PlacePhone>;
  if (route.view === 'hearts') return <PlacePhone on="library"><ShelfPage route={route} /></PlacePhone>;
  if (route.view === 'notifications') return <PlacePhone><NoticesPage film={film} index={index} route={route} /><Toast steering={steering} /></PlacePhone>;
  if (route.view === 'made') return <PlacePhone on="library"><MadeList film={film} index={index} /></PlacePhone>;
  if (route.view === 'film' || route.view === 'scene') {
    return <div className="app ed-phone"><main><FilmEditor film={film} scene={route.view === 'scene' ? route.id : undefined} /></main><Tabs on="film" /><KeySheet keys={keysTold(production.readonly)} /><Toast steering={steering} /></div>;
  }
  const one = { film, index, route, seen, steering, lost };
  // Turned sideways it is still the shot's page: the film on it must not be made anew.
  const shot = route.view === 'shot' ? index.shot(route.id) : undefined;
  if (shot && route.query.has('play')) return <div className="app pm-phone"><PlayMade key={shot.id} shot={shot} film={film} /></div>;
  if (shot && route.query.has('stranger')) return <div className="app pm-phone"><StrangerPage key={shot.id} shot={shot} asked={route.query.get('stranger')} /></div>;
  if (shot) return <div className="app ed-phone"><main><ShotPage key={shot.id} {...one} shot={shot} /></main><Tabs on="film" /><KeySheet keys={shotKeysTold(production.readonly)} /><Toast steering={steering} /></div>;
  const two = route.view === 'compare' ? index.shot(route.id) : undefined;
  return (
    <div className={`app view-${route.view}`}>
      <PhoneHead film={film} route={route} lost={lost} />
      {route.view === 'choose' ? <ChoosePage key={route.id} film={film} index={index} shot={route.id} steering={steering} />
        : <main className="columns"><div className="region middle">{two ? <Compare {...one} shot={two} /> : <NotThere />}</div></main>}
      <Tabs on={placeOf(route)} />
      <KeySheet />
      <Toast steering={steering} />
    </div>
  );
}

export function App() {
  const { film, lost } = useFilm();
  const phone = usePhone();
  useSending();
  useRenewal();
  const alone = standsAlone(useRoute().view === 'day' ? location.pathname : '');
  const shown = film ?? (alone ? NO_FILM : undefined);
  if (!shown && phone) return <Loading lost={lost} />;
  if (!shown) return <div className="waiting-room">{lost ? 'The server does not answer.' : 'Opening the film…'}</div>;
  return <><Site film={shown} lost={lost} /><GoOn /></>;
}
