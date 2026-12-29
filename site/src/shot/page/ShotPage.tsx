/**
 * One shot. Its regions: the picture, as large as the height allows; how it runs; the strip of what stands on the
 * screen; the shelf with the versions and the working material; and at the right, from top to foot, the talk. On a phone
 * they are one column, and the picture stays in sight.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { chooseVersion } from '../../../shared/cut.ts';
import type { Media, Shot, State } from '../../../shared/types.ts';
import { Said } from '../../cut/Said.tsx';
import { keeper } from '../../cut/keeper.ts';
import { useKeeper } from '../../cut/useKeeper.ts';
import type { Index } from '../../film-index.ts';
import { production } from '../../production.ts';
import { go, type Route } from '../../route.ts';
import { wholeScreen } from '../../screen/Glass.tsx';
import type { Steering } from '../../steering.ts';
import { mediaOf, nameOfFile } from '../../things/file-facts.ts';
import { open as openOver } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { threadsAbout } from '../../threads/useThreads.ts';
import { usePhone } from '../../ui/useNarrow.ts';
import { takeArrival } from '../arrival.ts';
import { Behind } from './Behind.tsx';
import { Head } from './Head.tsx';
import { shotKeys } from './keys.ts';
import { Picture } from './Picture.tsx';
import { Playback } from './Playback.tsx';
import { Posts, type Reached } from './Posts.tsx';
import { beside, firstOf, shelfOf, type Thing } from './shelf.ts';
import { Shelf } from './Shelf.tsx';
import { about, postsOf, spokenAt } from './spoken.ts';
import { Stage } from './stage.ts';
import { Strip } from './Strip.tsx';
import { Unfilmed } from './Unfilmed.tsx';
import { StageContext } from './use.ts';
import { drawnOn, putAway } from './useSend.ts';
import { Write } from './Write.tsx';
import '../../styles/shot-page.css';
import '../../styles/shot-talk.css';
import '../../styles/shot-page-phone.css';

interface Props { film: State; index: Index; route: Route; shot: Shot; steering: Steering }

const addressOf = (shot: string, file: string) => `/shot/${encodeURIComponent(shot)}?v=${encodeURIComponent(file)}`;

export function ShotPage({ film, index, route, shot, steering }: Props) {
  const phone = usePhone();
  const root = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const [stage] = useState(() => new Stage());
  const [, setTold] = useState(0);
  const [only, setOnly] = useState(false);
  const [reached, setReached] = useState<Reached>();
  useKeeper();
  useLayoutEffect(() => keeper.arrive(film.cut), [film.cut]);
  const { stands } = keeper.version ? keeper.now : film.cut;
  const shelf = useMemo(() => shelfOf(shot, stands), [shot, stands]);

  /** A file as it lies on the shelf; one that lies there no more, by what the film knows of it. */
  const thingOf = useCallback((file: string): Thing => {
    const media = mediaOf(file, index);
    return shelf.all.find((t) => t.media.path === file) ?? { media, name: nameOfFile(file, index), title: nameOfFile(file, index) };
  }, [shelf, index]);

  useEffect(() => stage.on('thing', () => setTold((n) => n + 1)), [stage]);
  useEffect(() => () => stage.leave(), [stage]);

  // What the address names comes to the screen; without a name the current version, and it stays when a newer one arrives.
  const asked = route.query.get('v') ?? undefined;
  const second = route.query.has('t') ? Number(route.query.get('t')) || 0 : undefined;
  const first = asked ?? firstOf(shelf)?.media.path;
  const wanted = asked ?? stage.media?.path ?? first;
  useLayoutEffect(() => {
    if (!wanted) return;
    const { media } = thingOf(wanted);
    if (stage.media?.path !== wanted) {
      if (media.kind === 'video' && takeArrival()) stage.show(media, 0, true);
      else if (second === undefined) stage.rest(media);
      else stage.show(media, second);
      if (media.kind === 'image' && !phone && drawnOn(wanted)) stage.draw();
    } else if (second !== undefined) stage.seek(second, false);
  }, [wanted, second]);
  const thing = wanted ? thingOf(wanted) : undefined;
  useEffect(() => { if (thing) stage.renew(thing.media); }, [stage, thing?.media]);

  const bring = useCallback((media: Media, at: number, play: boolean) => {
    if (media.kind === 'audio') return openOver(fileThing(media.path));
    stage.show(media, at, play);
    go(addressOf(shot.id, media.path), true);
  }, [stage, shot.id]);
  const press = useCallback((of: Thing, at: number) => bring(of.media, at, true), [bring]);
  const step = (by: 1 | -1) => { const next = beside(shelf, stage.media?.path, by); if (next) bring(next.media, 0, stage.playing); };
  /** Out of the talk: a clip of this shot comes to the screen, any other opens over the page. It runs where no second is named. */
  const fromTalk = (file: string, at?: number) => {
    const own = shelf.all.find((t) => t.media.path === file);
    if (!own) return openOver(fileThing(file, { at }));
    if (stage.media?.path === file && at !== undefined) stage.seek(at, false); else bring(own.media, at ?? 0, at === undefined);
  };

  const write = () => root.current?.querySelector<HTMLTextAreaElement>('.sp-box textarea')?.focus();
  const acts = { stage, step, whole: wholeScreen, write, letGo: () => { const holds = stage.held !== undefined || stage.drawing; if (holds) putAway(stage); return holds; } };
  const now = useRef(acts);
  now.current = acts;
  // Once, so that it stands before the keys of the whole site for as long as the page does.
  useEffect(() => {
    const on = (e: KeyboardEvent) => shotKeys(now.current)(e);
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);

  const posts = useMemo(() => postsOf(threadsAbout(film, index, shot.id)), [film, index, shot.id]);
  const file = thing?.media.path;
  const spoken = useMemo(() => spokenAt(posts, file), [posts, file]);
  const scene = index.sceneOf(shot.id)!;
  const mayStand = !production.readonly && thing?.version && !thing.version.current && thing.media.shownAt;
  const known = (path: string) => { const { media, title } = thingOf(path); return { media, name: title }; };
  const top = () => { if (!phone) feed.current?.scrollTo(0, 0); };
  return (
    <StageContext.Provider value={stage}>
      <div className={`sp cutroom${thing ? '' : ' is-bare'}${thing && thing.media.kind !== 'video' ? ' is-still' : ''}`} ref={root}>
        <div className="sp-left">
          {thing ? <Picture thing={thing} /> : <Unfilmed id={shot.id} name={shot.name} />}
          {thing && <Playback onStep={step} ends={[!!beside(shelf, file, -1), !!beside(shelf, file, 1)]} onCurrent={mayStand ? () => keeper.change(chooseVersion(keeper.now, shot.id, thing.media.path)) : undefined} />}
          {thing?.media.kind === 'video' && <Strip said={spoken} onReach={(one) => { stage.seek(one.second, false); setOnly(false); setReached((was) => ({ thread: one.thread, n: (was?.n ?? 0) + 1 })); }} />}
          <Shelf shelf={shelf} chosen={file} sideways={phone} onOpen={press}><Behind film={film} index={index} shot={shot} steering={steering} /></Shelf>
        </div>
        <aside className="sp-talk" aria-label="Talk" data-help="What was said about this shot, newest first. Press a small picture to see that clip at that second.">
          <Head film={film} index={index} shot={shot} scene={scene} shelf={shelf} file={file} steering={steering} />
          {thing && stage.media && !production.readonly && <Write film={film} index={index} shot={shot.id} media={thing.media} steering={steering} phone={phone} onSent={top} />}
          {thing && <label className="sp-only"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />Only this one</label>}
          <div className="sp-feed" ref={feed}>
            <Posts threads={only ? about(posts, file) : posts} reached={reached} landed={route.query.get('said') ?? undefined} known={known} onFile={fromTalk}
              empty={only ? 'Nothing said about this one yet.' : 'Nothing said yet.'} />
          </div>
        </aside>
        <Said />
      </div>
    </StageContext.Provider>
  );
}
