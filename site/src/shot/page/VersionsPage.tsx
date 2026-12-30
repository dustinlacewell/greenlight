/**
 * The page of what has versions, a shot or an element. Its regions: the picture, as large as the height allows; how it runs; the strip of what stands on the
 * screen; the shelf with the versions, the elements and the tests (on a wide desk a side of its own at the left); and at the right, from top to foot, the talk. On a phone
 * they are one column, and the picture stays in sight.
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { chooseVersion } from '../../../shared/cut.ts';
import type { Media, State } from '../../../shared/types.ts';
import { keeper } from '../../cut/keeper.ts';
import { useKeeper } from '../../cut/useKeeper.ts';
import type { Step } from '../../element/address.ts';
import type { Index, Versioned } from '../../film-index.ts';
import { subjectOfFile } from '../../desk/judge/subject.ts';
import { production } from '../../production.ts';
import { useRoomKeys } from '../../room/keys.ts';
import { Picture } from '../../room/Picture.tsx';
import { Playback } from '../../room/Playback.tsx';
import { Posts, type Reached } from '../../room/Posts.tsx';
import { CLIPS } from '../../room/side.ts';
import { about, postsOf, spokenAt } from '../../room/spoken.ts';
import { Strip } from '../../room/Strip.tsx';
import { StageContext, useOwnStage, useStands } from '../../room/use.ts';
import { Write } from '../../room/Write.tsx';
import { go, type Route } from '../../route.ts';
import type { Steering } from '../../steering.ts';
import { mediaOf, nameOfFile } from '../../things/file-facts.ts';
import { open as openOver } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { threadsAbout } from '../../threads/useThreads.ts';
import { SideEdge } from '../../ui/side/SideEdge.tsx';
import { usePhone, useRoomy } from '../../ui/useNarrow.ts';
import { Behind } from './Behind.tsx';
import { PageHead } from './PageHead.tsx';
import { beside, firstOf, shelfOf, type Shelf as Lies, type Thing } from './shelf.ts';
import { Shelf } from './Shelf.tsx';
import { Unfilmed } from './Unfilmed.tsx';
import { Uses } from './Uses.tsx';
import '../../styles/shot-page.css';
import '../../styles/shot-talk.css';
import '../../styles/shot-page-phone.css';

export interface PageProps { film: State; index: Index; route: Route; steering: Steering }

/** What a shot and an element each give the page. */
interface Props extends PageProps {
  made: Versioned;
  kind: 'shot' | 'element';
  /** its page, with this version on the screen */
  address: (file: string) => string;
  /** how one came to this page */
  from?: string[];
  way: Step[];
  /** said where nothing was made of it yet */
  unmade?: string;
  /** beside the name */
  dots: (shelf: Lies, file?: string) => ReactNode;
  /** the form that was asked for under the dots */
  changes?: ReactNode;
  /** what waits for the owner's word */
  asks?: (file?: string) => ReactNode;
}

export function VersionsPage({ film, index, route, steering, made, kind, address, from = [], way, unmade, dots, changes, asks }: Props) {
  const phone = usePhone();
  const roomy = useRoomy();
  const root = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const stage = useOwnStage();
  const [only, setOnly] = useState(false);
  const [reached, setReached] = useState<Reached>();
  useKeeper();
  useLayoutEffect(() => keeper.arrive(film.cut), [film.cut]);
  const { stands } = keeper.version ? keeper.now : film.cut;
  const shelf = useMemo(() => shelfOf(made, stands), [made, stands]);

  /** A file as it lies on the shelf; one that lies there no more, by what the film knows of it. */
  const thingOf = useCallback((file: string): Thing => {
    const media = mediaOf(file, index);
    return shelf.all.find((t) => t.media.path === file) ?? { media, name: nameOfFile(file, index), title: nameOfFile(file, index) };
  }, [shelf, index]);

  // What the address names comes to the screen; without a name the current version, and it stays when a newer one arrives.
  const asked = route.query.get('v') ?? undefined;
  const second = route.query.has('t') ? Number(route.query.get('t')) || 0 : undefined;
  const first = asked ?? firstOf(shelf)?.media.path;
  const wanted = asked ?? stage.media?.path ?? first;
  const thing = wanted ? thingOf(wanted) : undefined;
  useStands(stage, thing?.media, second, phone);

  const bring = useCallback((media: Media, at: number, play: boolean) => {
    // A loose sound opens over the page; one that is a version comes to the screen as any version does.
    if (media.kind === 'audio' && !shelf.versions.some((t) => t.media.path === media.path)) return openOver(fileThing(media.path));
    stage.show(media, at, play);
    go(address(media.path), true);
  }, [stage, address, shelf]);
  const press = useCallback((of: Thing, at: number) => bring(of.media, at, true), [bring]);
  const step = (by: 1 | -1) => { const next = beside(shelf, stage.media?.path, by); if (next) bring(next.media, 0, stage.playing); };
  /** Out of the talk: a clip of this page comes to the screen, any other opens over the page. It runs where no second is named. */
  const fromTalk = (file: string, at?: number) => {
    const own = shelf.all.find((t) => t.media.path === file);
    if (!own) return openOver(fileThing(file, { at }));
    if (stage.media?.path === file && at !== undefined) stage.seek(at, false); else bring(own.media, at ?? 0, at === undefined);
  };

  useRoomKeys(root, { stage, step });

  const posts = useMemo(() => postsOf(threadsAbout(film, index, made.id)), [film, index, made.id]);
  const file = thing?.media.path;
  const spoken = useMemo(() => spokenAt(posts, file), [posts, file]);
  const mayStand = !production.readonly && thing?.version && !thing.version.current && thing.media.shownAt;
  const known = (path: string) => { const { media, title } = thingOf(path); return { media, name: title }; };
  const linked = index.madeWith(made).length > 0 || index.usedBy(made.id).length > 0;
  const hasSide = roomy && (shelf.all.length > 0 || linked);
  const clips = { shelf, chosen: file, sideways: phone, onOpen: press, links: linked && <Uses index={index} made={made} stands={stands} from={from} /> };
  const behind = <Behind film={film} index={index} made={made} steering={steering} />;
  const top = () => { if (!phone) feed.current?.scrollTo(0, 0); };
  return (
    <StageContext.Provider value={stage}>
      <div className={`sp cutroom${thing ? '' : ' is-bare'}${thing && thing.media.kind !== 'video' ? ' is-still' : ''}${hasSide ? ' has-side' : ''}`} ref={root}>
        {hasSide && <Shelf {...clips} side />}
        {hasSide && <SideEdge side={CLIPS} />}
        <div className="sp-left">
          {thing ? <Picture thing={thing} /> : <Unfilmed id={made.id} name={made.name} words={unmade} />}
          {thing && <Playback onStep={step} ends={[!!beside(shelf, file, -1), !!beside(shelf, file, 1)]} onCurrent={mayStand ? () => keeper.change(chooseVersion(keeper.now, made.id, thing.media.path)) : undefined} />}
          {thing?.media.kind === 'video' && <Strip said={spoken} onReach={(one) => { stage.seek(one.second, false); setOnly(false); setReached((was) => ({ thread: one.thread, n: (was?.n ?? 0) + 1 })); }} />}
          {hasSide ? <div className="sp-shelf">{behind}</div> : <Shelf {...clips}>{behind}</Shelf>}
        </div>
        <aside className="sp-talk" aria-label="Talk" data-help={`Said about this ${kind}`}>
          <PageHead way={way} name={made.name} line={made.line} dots={dots(shelf, file)} changes={changes} />
          {asks?.(file)}
          {thing && stage.media && !production.readonly && <Write film={film} index={index} box={`${kind}:${made.id}`} subject={{ ...subjectOfFile(thing.media.path, index), media: thing.media, thing: made.id }} steering={steering} phone={phone} onSent={top} stay />}
          {thing && <label className="sp-only"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />Only this one</label>}
          <div className="sp-feed" ref={feed}>
            <Posts threads={only ? about(posts, file) : posts} reached={reached} landed={route.query.get('said') ?? undefined} known={known} onFile={fromTalk}
              empty={only ? 'Nothing said about this one yet.' : 'Nothing said yet.'} />
          </div>
        </aside>
      </div>
    </StageContext.Provider>
  );
}
