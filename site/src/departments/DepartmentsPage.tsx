/**
 * The departments: all departments as a list, and behind each its workshop. On the desk its shelves stand at the left and
 * what one took from them at the right; on a phone each is a page of its own. The address says all of it (address.ts).
 */
import { useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import type { Fields, Room } from '../../server/departments/shapes.ts';
import { address, go, subscribe } from '../route.ts';
import { SayOn } from '../things/SayOn.tsx';
import { pageOf } from '../things/thing.ts';
import { usePhone } from '../ui/useNarrow.ts';
import { above, parseAt, type At } from './address.ts';
import { Crumbs } from './Crumbs.tsx';
import { door, useDoor } from './data.ts';
import { ResearchMain, RoomMain, whoseOf } from './Main.tsx';
import { Results } from './Results.tsx';
import { SearchField } from './SearchField.tsx';
import { Parts, ResearchSide, RoomSide } from './Side.tsx';
import { AllRooms } from './AllRooms.tsx';
import { useScroll } from './useScroll.ts';
import { Waits } from './Waits.tsx';
import { Front } from './front/Front.tsx';
import './departments.css';
import './reading/reading.css';

interface Stands { at: At; words: string }
function useStands(): Stands & { url: string } {
  const url = useSyncExternalStore(subscribe, () => pageOf(address()));
  return useMemo(() => {
    const [path, search = ''] = url.split('?', 2);
    return { url, at: parseAt(path), words: new URLSearchParams(search).get('q')?.trim() ?? '' };
  }, [url]);
}

/** Esc goes one step up before the desk's own Esc leaves the place. */
function useStepUp({ at, words }: Stands): void {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.lightbox, .help, .thing') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      const to = above(words ? { ...at, part: at.dept ? 'thinking' : 'research', rest: '' } : at);
      if (!to) return;
      e.stopImmediatePropagation();
      go(to);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [at, words]);
}

const Regions = ({ side, children }: { side: ReactNode; children: ReactNode }) => <div className="dp-room">{side}<div className="dp-main">{children}</div></div>;

/** A phone's first page of a department: its front, and among it the search and its shelves. */
function RoomHome({ room, words }: { room: Room; words: string }) {
  const search = <SearchField key="search" dept={room.id} words={words} label={`Search all of ${room.name}`} />;
  if (words) return search;
  return <><Front room={room} whose={whoseOf(room)} shelves={<section className="fr-shelves"><h2>All they keep</h2>{search}<Parts room={room} /></section>} /><div className="dp-say"><SayOn thing={room.id} /></div></>;
}

function RoomPage({ at, words, phone }: Stands & { phone: boolean }) {
  const asked = useDoor<Room>(door.room(at.dept!));
  const room = asked.got;
  if (!room) return <div className="dp-alone"><Crumbs at={at} words={words} phone={phone} /><Waits asked={asked} none="There is no such department." /></div>;
  const found = words && <Results words={words} dept={room.id} whose={whoseOf(room)} of={room.name} />;
  if (phone) return <><Crumbs at={at} room={room} words={words} phone={phone} />{at.part === 'who' && <RoomHome room={room} words={words} />}{found || (at.part !== 'who' && <RoomMain room={room} at={at} />)}</>;
  return <Regions side={<RoomSide room={room} at={at} words={words} />}><Crumbs at={at} room={room} words={words} phone={phone} />{found || <RoomMain room={room} at={at} />}</Regions>;
}

function ResearchPage({ at, words, phone }: Stands & { phone: boolean }) {
  const fields = useDoor<Fields>(door.research).got?.fields;
  const nameOf = (id: string) => fields?.find((f) => f.id === id)?.name ?? '';
  const main = <><Crumbs at={at} words={words} nameOf={nameOf} phone={phone} /><ResearchMain at={at} search={phone && <SearchField words={words} label="Search everything" />} /></>;
  if (phone) return main;
  return <Regions side={<ResearchSide fields={fields} on={at.rest.split('/')[0]} words={words} />}>{main}</Regions>;
}

export function DepartmentsPage() {
  const { url, at, words } = useStands();
  const phone = usePhone();
  const ref = useRef<HTMLDivElement>(null);
  useScroll(ref, url);
  useStepUp({ at, words });
  const Page = at.dept ? RoomPage : at.part === 'research' ? ResearchPage : undefined;
  return <div className={phone ? 'dp phone' : 'dp'} ref={ref}>{Page ? <Page key={at.dept ?? 'research'} at={at} words={words} phone={phone} /> : <AllRooms words={words} />}</div>;
}
