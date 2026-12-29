/** A shot on a phone: the picture stays, its versions are swiped, its posts scroll, the answers are under the thumb. */
import { flushSync } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import type { Shot, State } from '../../../shared/types.ts';
import { Icon } from '../../deck/icons.tsx';
import type { ScreenHandle } from '../../deck/Screen.tsx';
import { useTurn } from '../../deck/theatre.ts';
import type { Index } from '../../film-index.ts';
import { PlaceTalk } from '../../history/around/PlaceTalk.tsx';
import { PlayLine } from '../../desk/play/PlayTab.tsx';
import { StrangerLine } from '../../desk/stranger/StrangerTab.tsx';
import { Brought } from '../../refs/Brought.tsx';
import { go, type Route } from '../../route.ts';
import { PhoneHead } from '../../shell/PhoneHead.tsx';
import type { Steering } from '../../steering.ts';
import { Folded } from '../../ui/Folded.tsx';
import { hours } from '../../ui/format.ts';
import { Markdown } from '../../ui/Markdown.tsx';
import { ThreadList } from '../../threads/ThreadList.tsx';
import { threadsAbout } from '../../threads/useThreads.ts';
import { openPlaying, takeArrival } from '../arrival.ts';
import { open as openThing } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { useFront } from '../useFront.ts';
import { Foot } from './Foot.tsx';
import { ShotSheets, type Open } from './ShotSheets.tsx';
import { Stage } from './Stage.tsx';
import { versions } from './versions.ts';
import { useAnswering } from './tapped.ts';
import { VersionRow } from './VersionRow.tsx';

interface Props { film: State; index: Index; route: Route; shot: Shot; steering: Steering; lost: boolean }

export function ShotPhone({ film, index, route, shot, steering, lost }: Props) {
  const scene = index.sceneOf(shot.id)!;
  const media = useFront(film, index, shot, route.query.get('v'));
  const [from, setFrom] = useState<number | undefined>(() => (media?.kind === 'video' && takeArrival() ? 0 : undefined));
  const said = route.query.get('said') ?? undefined;
  const at = Number(route.query.get('t')) || undefined;
  const [open, setOpen] = useState<Open>('');
  const [wholeLine, setWholeLine] = useState(false);
  const [talk, setTalk] = useState(false);
  const screen = useRef<ScreenHandle>(null);
  const answering = useAnswering(film, shot, scene.domain);
  const row = versions(shot);
  const turn = useTurn();
  const choose = (path: string) => {
    setFrom(undefined);
    answering.close();
    go(`/shot/${encodeURIComponent(shot.id)}?v=${encodeURIComponent(path)}`, true);
  };
  /** A tap on a film's still: it comes to the screen and runs. */
  const show = (path: string) => {
    if (shot.media.find((m) => m.path === path)?.kind !== 'video') return choose(path);
    openPlaying(() => {
      choose(path);
      setFrom(0);
    });
  };
  /** All of it happens inside the tap: a phone lets a film sound only then. */
  const play = (second: number) => {
    flushSync(() => setFrom(second));
    screen.current?.play(second);
  };
  // A second tapped in the talk on another version: that one comes to the screen, then it plays from there.
  const [wanted, setWanted] = useState<number>();
  useEffect(() => {
    if (wanted === undefined) return;
    setWanted(undefined);
    play(wanted);
  }, [media?.path]);
  const onFile = (path: string, second?: number) => {
    if (!shot.media.some((m) => m.path === path)) return openThing(fileThing(path, { at: second }));
    if (path === media?.path) return media.kind === 'video' ? play(second ?? 0) : undefined;
    if (second === undefined) return show(path);
    setWanted(second);
    choose(path);
  };
  const waitsLight = (shot.state === 'planned' || shot.state === 'concept') && !media?.shownAt;
  return (
    <div className="page-phone shot-phone">
      <PhoneHead film={film} route={route} lost={lost} onScreen={media}
        side={<>
          {turn && <button className="more-btn" aria-label="Turn sideways" onClick={turn}><Icon name="full" /></button>}
          <button className="more-btn" aria-label="More" onClick={() => setOpen('more')}>⋯</button>
        </>} />
      <div className="above">
        {media ? <Stage key={media.path} media={media} screen={screen} from={from} at={at} onPlay={play}
          wide={{ grade: answering.grade(media), onGrade: (g) => { setFrom(undefined); answering.judge(media, g); } }} />
          : <p className="no-picture">No picture yet.</p>}
        {media && <VersionRow theirs={row.theirs} rest={row.rest} waits={(m) => film.waiting.some((w) => w.type === 'showing' && w.file === m.path)} chosen={media.path} grade={answering.grade} onChoose={show} onMore={() => setOpen('tries')} />}
        {shot.line && <button className={`shot-line pinned${wholeLine ? ' open' : ''}`} onClick={() => setWholeLine(!wholeLine)}>{shot.line}</button>}
      </div>
      <div className="tk-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={!talk} onClick={() => setTalk(false)}>Posts</button>
        <button type="button" role="tab" aria-selected={talk} onClick={() => setTalk(true)}>The crew’s talk</button>
      </div>
      {talk ? <div className="talk-list"><PlaceTalk id={shot.id} /></div> : <div className="talk-list">
          <PlayLine id={shot.id} />
          <StrangerLine id={shot.id} film={media?.path} />
          <ThreadList threads={threadsAbout(film, index, shot.id)} about={shot.id} landed={said} onFile={onFile} empty="Nothing said about it yet." />
          {shot.pages.length > 0 && (
            <Folded title="What the crew wrote about this shot">
              {shot.pages.map((p) => <Folded key={p.path} title={p.title} peek={p.text}><Markdown text={hours(p.text)} /></Folded>)}
            </Folded>
          )}
          {film.references.some((r) => r.thing === shot.id) && <Brought film={film} index={index} thing={shot.id} steering={steering} />}
          {shot.moved && shot.moved.from !== scene.id && (
            <p className="moved">You moved it from {index.nameOf(shot.moved.from)}.
              <button onClick={() => void steering.apply({ op: 'move', id: shot.id, scene: shot.moved!.from, index: shot.moved!.place, at: shot.moved!.at },
                'Moved back.')}>Undo</button>
            </p>
          )}
        </div>}
      <Foot shot={shot.id} media={media} light={waitsLight ? { given: shot.green } : undefined} answering={answering}
        asked={film.waiting.some((w) => (w.type === 'showing' && w.file === media?.path) || (w.type === 'concept' && w.thing === shot.id))}
        stop={() => screen.current?.stop()} steering={steering} />
      <ShotSheets open={open} setOpen={setOpen} film={film} index={index} shot={shot} steering={steering} chosen={media?.path} onChoose={show} />
      {steering.said && <div className="toast" role="status" onClick={steering.hush}>{steering.said}</div>}
    </div>
  );
}
