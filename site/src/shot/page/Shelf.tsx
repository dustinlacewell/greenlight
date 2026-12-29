/** Beneath the picture: every version of the shot, then its working material by subject; a card is pressed, and it plays large. */
import { memo, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { Icon } from '../../deck/icons.tsx';
import { GRADES } from '../../deck/Grades.tsx';
import { wornBy } from '../../deck/worn.ts';
import { Face } from '../../screen/Face.tsx';
import { Sign } from '../../screen/signs.tsx';
import { onSheets, RANK, sheetOf, wantSheet } from '../../screen/sheets.ts';
import { length } from '../../ui/format.ts';
import type { Media } from '../../../shared/types.ts';
import { shownOf, type Shelf as Lies, type Thing } from './shelf.ts';
import { useStage } from './use.ts';

const [NARROWEST, GAP] = [186, 14];
/** nearer to the edge than this one means the start */
const START = .03;

/** What the picture shows of this very film. */
function Running({ film }: { film: Media }) {
  const { over, second } = useStage('run');
  useSyncExternalStore(onSheets, () => !!sheetOf(film), () => false);
  return <Face film={film} second={over ?? second} />;
}

function Mark({ media }: { media: Media }) {
  const worn = GRADES.find(([grade]) => grade === wornBy(media));
  return worn ? <span className={`sp-mark v-${worn[0]}`} role="img" aria-label={worn[1]} title={worn[1]}><Icon name={worn[2]} size={16} /></span> : null;
}

const Card = memo(function Card({ thing, open, onOpen }: { thing: Thing; open: boolean; onOpen: (thing: Thing, second: number) => void }) {
  const { media, name, title, version } = thing;
  const film = media.kind === 'video';
  const [over, setOver] = useState<number>();
  useSyncExternalStore(onSheets, () => over !== undefined && !!sheetOf(media), () => false);
  /** How far into the film the pointer stands on its picture. */
  const share = (e: MouseEvent) => {
    const r = e.currentTarget.querySelector('i')!.getBoundingClientRect();
    return film && media.seconds && e.clientY < r.bottom ? Math.max(0, Math.min(.99, (e.clientX - r.left) / r.width)) : undefined;
  };
  const moved = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || open) return;
    const at = share(e);
    if (at !== undefined) wantSheet(media, RANK.hand);
    setOver(at === undefined ? undefined : at * media.seconds!);
  };
  const press = (e: MouseEvent) => {
    const at = (matchMedia('(hover: hover)').matches && share(e)) || 0;
    setOver(undefined);
    onOpen(thing, at > START ? at * media.seconds! : 0);
  };
  return (
    <div className={`ed-card${open ? ' open' : ''}${media.kind === 'audio' ? ' bare' : ''}`} role="button" tabIndex={0} aria-current={open || undefined} title={title} data-file={media.path}
      onPointerMove={moved} onPointerLeave={() => setOver(undefined)} onClick={press} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onOpen(thing, 0); } }}>
      <i>{version?.current && <u>Current</u>}{media.kind === 'audio' ? <Sign name="sound" /> : film && open ? <Running film={media} /> : <Face film={media} second={over} />}</i>
      <p><b>{name}</b><Mark media={media} />{film && !!media.seconds && <span>{length(media.seconds)}</span>}</p>
    </div>
  );
});

interface SetProps { things: Thing[]; name: string; chosen?: string; columns: number; onOpen: (thing: Thing, second: number) => void }

/** Two rows, and the rest once it is asked for or stands on the screen. */
function Set({ things, name, chosen, columns, onOpen }: SetProps) {
  const few = shownOf(things.length, columns);
  const [all, setAll] = useState(false);
  const beyond = things.findIndex((t) => t.media.path === chosen) >= few;
  useEffect(() => { if (beyond) setAll(true); }, [beyond]);
  const shown = all || beyond ? things : things.slice(0, few);
  return (
    <>
      <div className="ed-set" role="group" aria-label={name}>{shown.map((t) => <Card key={t.media.path} thing={t} open={t.media.path === chosen} onOpen={onOpen} />)}</div>
      {shown.length < things.length && <button className="sp-all" onClick={() => setAll(true)}>Show all {things.length}</button>}
    </>
  );
}

/** How many cards lie side by side. On a phone a subject is one row that goes sideways, and has all of them. */
function useColumns(sideways: boolean) {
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

interface Props { shelf: Lies; chosen?: string; sideways: boolean; onOpen: (thing: Thing, second: number) => void; /** what lies behind the clips */ children?: ReactNode }

export function Shelf({ shelf: { versions, work }, chosen, sideways, onOpen, children }: Props) {
  const { shelf, columns } = useColumns(sideways);
  const set = { chosen, columns, onOpen };
  // One that is stepped to with a key comes into sight.
  useEffect(() => { if (!sideways) shelf.current?.querySelector('.ed-card.open')?.scrollIntoView({ block: 'nearest' }); }, [chosen, sideways, shelf]);
  return (
    <section className="sp-shelf" ref={shelf} aria-label="Versions and working material" data-help="Every version of this shot, and what was made on the way to it. Press one to see it large.">
      {versions.length > 0 && <><h2>Versions</h2><Set things={versions} name="Versions" {...set} /></>}
      {work.length > 0 && <h2>Working material</h2>}
      {work.map(({ name, things }) => <div className="sp-subject" key={name}><h3>{name}</h3><Set things={things} name={name} {...set} /></div>)}
      {children}
    </section>
  );
}
