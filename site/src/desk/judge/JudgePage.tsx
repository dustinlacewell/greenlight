/**
 * Judge: what was handed in, one thing after another. It is the room of a shot's page (src/room): the picture, how it
 * runs, the strip, the shelf with what waits and what was judged (on a wide desk a side of its own at the left), and at the right what is asked, the answer, and what
 * the owner said before. After Send the next one comes.
 */
import { useMemo, useRef, useState } from 'react';
import type { State } from '../../../shared/types.ts';
import { givenMarks, wornBy } from '../../deck/worn.ts';
import type { Index } from '../../film-index.ts';
import { production } from '../../production.ts';
import { useRoomKeys } from '../../room/keys.ts';
import { idOf, type Lying } from '../../room/lying.ts';
import { Picture } from '../../room/Picture.tsx';
import { Playback } from '../../room/Playback.tsx';
import { Posts, type Reached } from '../../room/Posts.tsx';
import { Sent } from '../../room/Sent.tsx';
import { postsOf, spokenAt } from '../../room/spoken.ts';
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
import type { SideOf } from '../../ui/side/side.ts';
import { usePhone, useRoomy } from '../../ui/useNarrow.ts';
import { cardAddress, fileAddress } from './address.ts';
import { ChoiceAnswer } from './ChoiceAnswer.tsx';
import { stepped } from './front.ts';
import { Head } from './Head.tsx';
import { IdeaAnswer } from './IdeaAnswer.tsx';
import { judgedOf } from './judged.ts';
import { BothAnswers, QuestionAnswer } from './QuestionAnswer.tsx';
import { askAbout, questionOf } from './queue.ts';
import { saidBefore } from './said.ts';
import { Shelf } from './Shelf.tsx';
import { shownOf, shownOfCard } from './shown.ts';
import { subjectOfCard, subjectOfFile } from './subject.ts';
import { judgedTiles, optionTiles, waitingTiles } from './tiles.ts';
import { useChoice } from './useChoice.ts';
import { useFront } from './useFront.ts';
import { useQueue } from './useQueue.ts';
import { Words } from './Words.tsx';
import '../../styles/shot-page.css';
import '../../styles/shot-talk.css';
import '../../styles/shot-page-phone.css';
import '../../styles/judge.css';

/** At the left of the picture, where the page is wide enough: what waits, and what was judged. */
const CLIPS: SideOf = { id: 'judge', at: 'left', name: 'the clips', first: 272, least: 224, most: 0.35 };
const NOTHING = 'Nothing waits for you';

interface Props { film: State; index: Index; route: Route; steering: Steering }

export function JudgePage({ film, index, route, steering }: Props) {
  const phone = usePhone();
  const roomy = useRoomy();
  const root = useRef<HTMLDivElement>(null);
  const stage = useOwnStage();
  const [reached, setReached] = useState<Reached>();
  const left = useQueue(film, index);
  const judged = judgedOf(film.entries, givenMarks());
  const { card, file, offer, next } = useFront(film, index, route, left, judged[0]?.file);
  const choice = useChoice(offer ? card!.key : '', offer, index, steering);

  const showing = file ? film.entries.find((e) => e.kind === 'shown' && e.file === file) : undefined;
  const one = card ? ('file' in card ? subjectOfCard(card) : undefined) : file ? subjectOfFile(file, index, showing?.body, showing?.links[0] ?? judged.find((j) => j.file === file)?.thing) : undefined;
  const options = card?.type === 'choice' ? card.options : undefined;
  const shown = one ? shownOf(one, index) : card && !('file' in card) ? shownOfCard(card, index, options?.[choice.at]) : undefined;
  const { screen, thing = 'film' } = shown ?? {};
  const media = screen?.media;
  useStands(stage, media, undefined, phone);

  const posts = useMemo(() => saidBefore(postsOf(threadsAbout(film, index, thing)), thing, media?.path), [film, index, thing, media?.path]);

  const waiting = waitingTiles(left);
  const tiles = options && optionTiles(options, choice.wears);
  /** It runs from the second that was pressed; to one that is stepped to, as the one before it ran. */
  const bring = ({ media }: Lying, second: number, play: boolean) => { if (media && media.kind !== 'audio') stage.show(media, second, play); };
  const toOption = (to: Lying, second: number, play = true) => { bring(to, second, play); choice.setAt(tiles!.indexOf(to)); };
  const toCard = (to: Lying, second: number, play = true) => { if (left.some((c) => c.key === to.id && 'file' in c)) bring(to, second, play); go(cardAddress(to.id!), true); };
  const toJudged = (to: Lying, second: number, play = true) => { bring(to, second, play); go(fileAddress(to.media!.path), true); };
  const old = judgedTiles(judged, index);
  const [row, open, here] = tiles ? [tiles, toOption, media?.path] as const : card ? [waiting, toCard, card.key] as const : [old, toJudged, file] as const;
  const at = row.findIndex((t) => idOf(t) === here);
  const step = (by: number) => { const to = at < 0 ? undefined : row[at + by]; if (to) open(to, 0, stage.playing); };
  const further = (by: number) => { const key = stepped(left, card?.key, by); if (key) go(cardAddress(key), true); };
  useRoomKeys(root, { stage, step, own: { j: () => further(1), k: () => further(-1), ...(tiles && !stage.isFilm ? { ArrowLeft: () => step(-1), ArrowRight: () => step(1) } : {}) } });

  const onSent = (answered: boolean) => {
    stage.letGo();
    if (answered) next();
    root.current?.scrollTo(0, 0);
  };
  const sent = !production.readonly && <Sent index={index} steering={steering} />;
  const answer = { steering, phone, onSent, children: sent };
  const ask = card ? questionOf(card, one && wornBy(one.media)) : left.length || route.query.has('f') ? askAbout(one && wornBy(one.media)) : NOTHING;
  /** Out of the talk: the film in front goes to that second, any other opens over the page. */
  const fromTalk = (path: string, second?: number) => { if (path === media?.path && second !== undefined) stage.seek(second, false); else openOver(fileThing(path, { at: second })); };

  const optionRow = tiles && { things: tiles, chosen: media?.path, onOpen: toOption };
  const clips = { waiting: { things: waiting, chosen: card?.key, onOpen: toCard }, judged: { things: old, chosen: file, onOpen: toJudged } };

  if (!shown) return <div className="sp cutroom is-judge is-empty" ref={root}><Words>{NOTHING}</Words><div className="sp-write">{sent}</div></div>;
  return (
    <StageContext.Provider value={stage}>
      <div className={`sp cutroom is-judge${media?.kind === 'video' ? '' : ' is-still'}${roomy ? ' has-side' : ''}${tiles ? ' has-options' : ''}`} ref={root}>
        {roomy && <Shelf {...clips} side />}
        {roomy && <SideEdge side={CLIPS} />}
        <div className="sp-left">
          {screen ? <Picture thing={screen} /> : <Words>{shown.words!}</Words>}
          {media?.kind === 'video' && <Playback onStep={step} ends={[at > 0, at >= 0 && at < row.length - 1]} />}
          {media?.kind === 'video' && <Strip said={spokenAt(posts, media.path)} onReach={(to) => { stage.seek(to.second, false); setReached((was) => ({ thread: to.thread, n: (was?.n ?? 0) + 1 })); }} />}
          {roomy ? optionRow && <Shelf options={optionRow} /> : <Shelf options={optionRow} {...clips} sideways={phone} />}
        </div>
        <aside className="sp-talk" aria-label="Your answer" data-help="Your verdict">
          <Head film={film} shown={shown} ask={ask} bet={offer && { shot: offer.thing, ts: offer.ts }} steering={steering} />
          {production.readonly ? card?.type === 'question' && <BothAnswers card={card} /> : one ? <Write key={one.file} film={film} index={index} box={`verdict:${one.file}`} subject={one} steering={steering} phone={phone} onSent={onSent} />
            : card?.type === 'idea' ? <IdeaAnswer key={card.key} card={card} {...answer} /> : card?.type === 'question' ? <QuestionAnswer key={card.key} card={card} {...answer} />
              : <ChoiceAnswer choice={choice} {...answer} />}
          {posts.length > 0 && <h2 className="jd-before">What you said before</h2>}
          {posts.length > 0 && <div className="sp-feed"><Posts key={thing} threads={posts} reached={reached} landed={route.query.get('said') ?? undefined} onFile={fromTalk} empty=""
            known={(path) => ({ media: mediaOf(path, index), name: nameOfFile(path, index) })} /></div>}
        </aside>
      </div>
    </StageContext.Provider>
  );
}
