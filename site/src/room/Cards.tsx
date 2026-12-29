/** The cards on a shelf, as sets of two rows; a card is pressed, and it comes to the screen, a film at the second that was pressed. */
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import type { Grade, Media } from '../../shared/types.ts';
import { Icon } from '../deck/icons.tsx';
import { GRADES } from '../deck/Grades.tsx';
import { wornBy } from '../deck/worn.ts';
import { Face } from '../screen/Face.tsx';
import { Sign } from '../screen/signs.tsx';
import { onSheets, RANK, sheetOf, wantSheet } from '../screen/sheets.ts';
import { length } from '../ui/format.ts';
import { idOf, shownOf, type Lying } from './lying.ts';
import { useStage } from './use.ts';

const [NARROWEST, GAP] = [186, 14];
/** nearer to the edge than this one means the start */
const START = .03;

/** What the picture shows of this very film. */
function Running({ film }: { film: Media }) {
  const { media, over, second } = useStage('run');
  useSyncExternalStore(onSheets, () => !!sheetOf(film), () => false);
  return <Face film={film} second={media?.path === film.path ? over ?? second : undefined} />;
}

function Mark({ grade }: { grade?: Grade | null }) {
  const worn = GRADES.find(([key]) => key === grade);
  return worn ? <span className={`sp-mark v-${worn[0]}`} role="img" aria-label={worn[1]} title={worn[1]}><Icon name={worn[2]} size={16} /></span> : null;
}

type Open<T> = (one: T, second: number) => void;

function CardOf<T extends Lying>({ one, open, onOpen }: { one: T; open: boolean; onOpen: Open<T> }) {
  const { media, name, title, badge, line } = one;
  const film = media?.kind === 'video';
  const [over, setOver] = useState<number>();
  useSyncExternalStore(onSheets, () => over !== undefined && !!media && !!sheetOf(media), () => false);
  /** How far into the film the pointer stands on its picture. */
  const share = (e: MouseEvent) => {
    const r = e.currentTarget.querySelector('i')!.getBoundingClientRect();
    return film && media.seconds && e.clientY < r.bottom ? Math.max(0, Math.min(.99, (e.clientX - r.left) / r.width)) : undefined;
  };
  const moved = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || open) return;
    const at = share(e);
    if (at !== undefined) wantSheet(media!, RANK.hand);
    setOver(at === undefined ? undefined : at * media!.seconds!);
  };
  const press = (e: MouseEvent) => {
    const at = (matchMedia('(hover: hover)').matches && share(e)) || 0;
    setOver(undefined);
    onOpen(one, at > START ? at * media!.seconds! : 0);
  };
  return (
    <div className={`ed-card${open ? ' open' : ''}${!media || media.kind === 'audio' ? ' bare' : ''}`} role="button" tabIndex={0} aria-current={open || undefined} title={title} data-file={media?.path}
      onPointerMove={moved} onPointerLeave={() => setOver(undefined)} onClick={press} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onOpen(one, 0); } }}>
      <i>{badge && <u>{badge}</u>}{!media ? <Icon name="words" size={22} /> : media.kind === 'audio' ? <Sign name="sound" /> : film && open ? <Running film={media} /> : <Face film={media} second={over} />}</i>
      <p><b>{name}</b><Mark grade={one.wears === undefined ? media && wornBy(media) : one.wears} />{film && !!media.seconds && <span>{length(media.seconds)}</span>}</p>
      {line && <small>{line}</small>}
    </div>
  );
}
const Card = memo(CardOf) as typeof CardOf;

/** How many cards lie side by side. On a phone a subject is one row that goes sideways, and has all of them. */
export function useColumns(sideways: boolean): { shelf: RefObject<HTMLElement | null>; columns: number } {
  const shelf = useRef<HTMLElement>(null);
  const [columns, setColumns] = useState(4);
  useEffect(() => {
    if (sideways) return;
    const measure = () => {
      const { paddingLeft, paddingRight } = getComputedStyle(shelf.current!);
      const wide = shelf.current!.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      setColumns(Math.max(1, Math.floor((wide + GAP) / (NARROWEST + GAP))));
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(shelf.current!);
    return () => size.disconnect();
  }, [sideways]);
  return { shelf, columns: sideways ? Infinity : columns };
}

interface Props<T> { things: T[]; name: string; /** what stands on the screen */ chosen?: string; columns: number; onOpen: Open<T>; /** none is kept back */ whole?: boolean }

/** Two rows, and the rest once it is asked for or stands on the screen. */
export function CardSet<T extends Lying>({ things, name, chosen, columns, onOpen, whole }: Props<T>) {
  const row = useRef<HTMLDivElement>(null);
  const few = whole ? Infinity : shownOf(things.length, columns);
  const [all, setAll] = useState(false);
  const beyond = things.findIndex((t) => idOf(t) === chosen) >= few;
  useEffect(() => { if (beyond) setAll(true); }, [beyond]);
  // In a row that goes sideways the open one comes into sight; the page itself stays where it is.
  useLayoutEffect(() => {
    const open = row.current!.querySelector<HTMLElement>('.ed-card.open');
    if (columns === Infinity && open) row.current!.scrollTo({ left: open.offsetLeft - (row.current!.clientWidth - open.offsetWidth) / 2 });
  }, [chosen, columns]);
  const shown = all || beyond ? things : things.slice(0, few);
  return (
    <>
      <div className="ed-set" ref={row} role="group" aria-label={name}>{shown.map((t) => <Card key={idOf(t)} one={t} open={idOf(t) === chosen} onOpen={onOpen} />)}</div>
      {shown.length < things.length && <button className="sp-all" onClick={() => setAll(true)}>Show all {things.length}</button>}
    </>
  );
}

/** One that is stepped to with a key comes into sight. */
export function useInSight(shelf: RefObject<HTMLElement | null>, chosen: string | undefined, sideways: boolean): void {
  useEffect(() => { if (!sideways) shelf.current?.querySelector('.ed-card.open')?.scrollIntoView({ block: 'nearest' }); }, [chosen, sideways, shelf]);
}
