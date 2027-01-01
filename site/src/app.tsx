/** Which page stands: the desk's places, or the phone's own pages. */
import { production } from './production.ts';
import { useEffect, useMemo } from 'react';
import { standsAlone } from '../shared/early.ts';
import type { State } from '../shared/types.ts';
import { useFilm } from './use-film.ts';
import { useKeptTold } from './cut/told.ts';
import { useSending } from './deck/box.ts';
import { GoOn } from './deck/GoOn.tsx';
import { Loading } from './deck/Loading.tsx';
import { Tabs } from './deck/Tabs.tsx';
import { Desk } from './desk/Desk.tsx';
import { JudgePage } from './desk/judge/JudgePage.tsx';
import { judgeKeysTold } from './desk/judge/keys.ts';
import { useQueue } from './desk/judge/useQueue.ts';
import { PlayMade } from './desk/play/PlayMade.tsx';
import { StrangerPage } from './desk/stranger/StrangerPage.tsx';
import { pageNamed, placeOf, placeRow } from './desk/places.ts';
import { NoticesPage } from './bell/NoticesPage.tsx';
import { CookingPage } from './cooking/CookingPage.tsx';
import { TalkPage } from './talk/TalkPage.tsx';
import { DepartmentsPage } from './departments/index.ts';
import { HeartKey } from './heart/HeartKey.tsx';
import { HistoryPage } from './history/HistoryPage.tsx';
import { LovedPage } from './heart/LovedPage.tsx';
import { HomePage } from './home/HomePage.tsx';
import { WorkPage } from './now/WorkPage.tsx';
import { ElementPage } from './element/ElementPage.tsx';
import { ElementsPage } from './element/ElementsPage.tsx';
import { indexOf } from './film-index.ts';
import { NO_FILM } from './no-film.ts';
import { useKeys } from './keys.ts';
import { useRenewal } from './renew.ts';
import { useRoute } from './route.ts';
import { useSeen } from './seen.ts';
import { useSteering } from './steering.ts';
import { HereProvider, type Here } from './things/here.tsx';
import { Opened } from './things/Opened.tsx';
import { PlayPage } from './play/PlayPage.tsx';
import { KeySheet } from './shell/KeySheet.tsx';
import { PhoneHead } from './shell/PhoneHead.tsx';
import { PlacePhone } from './shell/PlacePhone.tsx';
import { FilmEditor } from './editor/FilmEditor.tsx';
import { keysTold } from './editor/keys.ts';
import { NotThere } from './film/NotThere.tsx';
import { Compare } from './shot/Compare.tsx';
import { shotKeysTold } from './shot/page/keys.ts';
import { ShotPage } from './shot/page/ShotPage.tsx';
import { usePeersTold } from './settings/peers/told.ts';
import { Settings } from './settings/Settings.tsx';
import { Table } from './ui/table/Table.tsx';
import { Toasts } from './toast/Toasts.tsx';
import { useLineTold } from './toast/use.ts';
import { usePhone } from './ui/useNarrow.ts';

/** The page, and the thing that is opened over it: both have the same film and the same way back. */
function Site({ film }: { film: State }) {
  const index = useMemo(() => indexOf(film), [film]);
  const steering = useSteering();
  useKeptTold();
  usePeersTold();
  const here = { film, index, steering };
  return <HereProvider value={here}><Table /><Page {...here} /><Opened /><Settings /><HeartKey /></HereProvider>;
}

function Page({ film, index, steering }: Here) {
  const route = useRoute();
  const ofAThing = ['shot', 'scene', 'compare', 'element'].includes(route.view);
  const open = ofAThing ? route.id : 'film';
  const seen = useSeen(film, index, open);
  const phone = usePhone();
  const waiting = useQueue(film, index).length;
  useEffect(() => {
    const where = pageNamed(route) ?? placeRow(placeOf(route)).name;
    const what = route.view === 'play' ? 'The film so far' : ofAThing ? index.nameOf(route.id) : where;
    document.title = `${waiting ? `(${waiting}) ` : ''}${what} · ${production.name}`;
  }, [route.view, route.id, waiting, ofAThing, index, film.title]);
  useKeys(route, index, film.cut.stands, steering.undo);
  if (route.view === 'play') return <PlayPage film={film} index={index} />;
  // 800 px and wider, and not a phone on its side: the desk.
  if (!phone) return <Desk film={film} index={index} route={route} seen={seen} steering={steering} />;
  if (route.view === 'home') return <PlacePhone on="home" days><HomePage route={route} /></PlacePhone>;
  if (route.view === 'work') return <><WorkPage route={route} /></>;
  const given = { film, index, route, steering };
  if (route.view === 'hearts') return <PlacePhone on="loved"><LovedPage route={route} /></PlacePhone>;
  if (placeOf(route) === 'departments') return <PlacePhone on="departments"><DepartmentsPage {...given} /></PlacePhone>;
  if (placeOf(route) === 'director') return <PlacePhone on="director"><TalkPage route={route} /></PlacePhone>;
  if (route.view === 'day' || route.view === 'days') return <PlacePhone on="home"><HistoryPage route={route} /></PlacePhone>;
  if (route.view === 'cooking') return <PlacePhone on="cooking"><CookingPage /></PlacePhone>;
  if (route.view === 'elements') return <PlacePhone on="elements"><ElementsPage {...given} /></PlacePhone>;
  if (route.view === 'notifications') return <PlacePhone><NoticesPage film={film} index={index} route={route} /></PlacePhone>;
  if (route.view === 'film' || route.view === 'scene') {
    return <div className="app ed-phone"><main><FilmEditor film={film} scene={route.view === 'scene' ? route.id : undefined} /></main><Tabs on="film" /><KeySheet keys={keysTold(production.readonly)} /></div>;
  }
  const one = { film, index, route, seen, steering };
  if (route.view === 'judge' || route.view === 'choose') return <div className="app ed-phone"><main><JudgePage {...one} /></main><Tabs on="judge" /><KeySheet keys={judgeKeysTold(production.readonly)} /></div>;
  // Turned sideways it is still the shot's page: the film on it must not be made anew.
  const shot = route.view === 'shot' ? index.shot(route.id) : undefined;
  if (shot && route.query.has('play')) return <div className="app pm-phone"><PlayMade key={shot.id} shot={shot} film={film} /></div>;
  if (shot && route.query.has('stranger')) return <div className="app pm-phone"><StrangerPage key={shot.id} shot={shot} asked={route.query.get('stranger')} /></div>;
  if (shot) return <div className="app ed-phone"><main><ShotPage key={shot.id} {...one} shot={shot} /></main><Tabs on="film" /><KeySheet keys={shotKeysTold(production.readonly)} /></div>;
  const element = route.view === 'element' ? index.element(route.id) : undefined;
  if (element) return <div className="app ed-phone"><main><ElementPage key={element.id} {...one} element={element} /></main><Tabs on="elements" /><KeySheet keys={shotKeysTold(production.readonly, 'element')} /></div>;
  const two = route.view === 'compare' ? index.shot(route.id) : undefined;
  return (
    <div className={`app view-${route.view}`}>
      <PhoneHead film={film} route={route} />
      <main className="columns"><div className="region middle">{two ? <Compare {...one} shot={two} /> : <NotThere />}</div></main>
      <Tabs on={placeOf(route)} />
      <KeySheet />
    </div>
  );
}

/** A production whose settings can't be used has nothing to show but why. */
export const App = () => (production.refused ? <div className="waiting-room">{production.refused}</div> : <Film />);

function Film() {
  const { film, lost } = useFilm();
  useSending();
  useRenewal();
  useLineTold('film', lost);
  return <><Shown film={film} /><Toasts /></>;
}

function Shown({ film }: { film?: State }) {
  const phone = usePhone();
  const alone = standsAlone(useRoute().view === 'day' ? location.pathname : '');
  const shown = film ?? (alone ? NO_FILM : undefined);
  if (!shown) return phone ? <Loading /> : <div className="waiting-room">Loading…</div>;
  return <><Site film={shown} /><GoOn /></>;
}
