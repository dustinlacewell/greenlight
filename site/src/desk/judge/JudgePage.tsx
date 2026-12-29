/** Judge: one film at a time. What waits on the left, the one in front large, what it answers on the right. */
import { useRef } from 'react';
import type { State } from '../../../shared/types.ts';
import { answered, box, useBox } from '../../deck/box.ts';
import { cardsOf, inTurn, type Card } from '../../deck/cards.ts';
import { givenMarks, wornBy } from '../../deck/worn.ts';
import type { Index } from '../../film-index.ts';
import { production } from '../../production.ts';
import { go, type Route } from '../../route.ts';
import type { Steering } from '../../steering.ts';
import { useNow } from '../../ui/useNow.ts';
import { Link } from '../../ui/Link.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { OpenLink } from '../../things/OpenLink.tsx';
import { fileThing } from '../../things/thing.ts';
import { BetLine } from '../bet/BetLine.tsx';
import { About } from './About.tsx';
import { judgedToday } from './judged.ts';
import { JudgedList, WaitingList } from './Lists.tsx';
import { NothingWaits } from './NothingWaits.tsx';
import { OneChoice } from './OneChoice.tsx';
import { OneFilm } from './OneFilm.tsx';
import { OneIdea } from './OneIdea.tsx';
import { OneQuestion } from './OneQuestion.tsx';
import { askAbout, frontOf, questionOf, stepped } from './queue.ts';
import { subjectOfCard, subjectOfFile } from './subject.ts';
import { UndoLine } from './UndoLine.tsx';
import { useQueueKeys } from './useQueueKeys.ts';

interface Props { film: State; index: Index; route: Route; steering: Steering }

export const useQueue = (film: State, index: Index): Card[] => {
  useBox();
  return inTurn(cardsOf(film, index), new Set([...answered, ...box.cards()]), []);
};

export function JudgePage({ film, index, route, steering }: Props) {
  const left = useQueue(film, index);
  const now = useNow();
  // What they open again by its file, or a choice by its address, stands in front of the row.
  const file = route.query.get('f');
  const shot = route.view === 'choose' ? route.id : undefined;
  const offer = shot ? film.choices.find((c) => c.thing === shot) : undefined;
  const held = useRef<string>(undefined);
  const card = file ? undefined : shot ? left.find((c) => c.type === 'choice' && c.thing === shot) : frontOf(left, route.query.get('at'), held.current);
  if (!file && !shot) held.current = card?.key;
  const next = () => go('/judge', true);
  useQueueKeys((by) => {
    const key = stepped(left, card?.key ?? '', by);
    if (key) go(`/judge?at=${encodeURIComponent(key)}`, true);
  });

  const again = file ? subjectOfFile(file, index, film.entries.find((e) => e.kind === 'shown' && e.file === file)?.body,
    film.entries.find((e) => e.file === file)?.links[0]) : undefined;
  const choiceShot = shot ?? (card?.type === 'choice' ? card.thing : undefined);
  const choice = choiceShot ? offer ?? film.choices.find((c) => c.thing === choiceShot) : undefined;
  const thing = again?.thing ?? shot ?? card?.thing;

  // One press to what was said around it; nothing of it stands between them and the picture.
  const judged = again?.file ?? (card && 'media' in card ? card.media?.path : undefined);

  let head = 'Judge';
  let body = <NothingWaits film={film} index={index} />;
  if (again) {
    head = askAbout(wornBy(again.media));
    body = <OneFilm key={again.file} film={film} subject={again} steering={steering} onSent={next} />;
  } else if (choiceShot && choice && index.shot(choiceShot) && index.sceneOf(choiceShot)) {
    head = 'Which of these are good?';
    body = <OneChoice key={`${choiceShot}:${choice.ts}`} film={film} index={index} shot={choiceShot} offer={choice} steering={steering} onSent={next} />;
  } else if (card?.type === 'idea') {
    head = questionOf(card);
    body = <OneIdea key={card.key} card={card} steering={steering} onSent={next} />;
  } else if (card?.type === 'question') {
    head = questionOf(card);
    body = <OneQuestion key={card.key} film={film} card={card} steering={steering} onSent={next} />;
  } else if (card && card.type !== 'choice') {
    head = questionOf(card, wornBy(card.media));
    body = <OneFilm key={card.key} film={film} subject={subjectOfCard(card)} steering={steering} onSent={next} />;
  }

  return (
    <div className="page-judge">
      <div className="judge-left">
        <WaitingList cards={left} front={card?.key} />
        <JudgedList rows={judgedToday(film.entries, now, givenMarks())} index={index} open={file} />
        {production.bets && <Link className="eye-link" to="/words/eye">Do they know your eye?</Link>}
      </div>
      <Panel name={head} icon="eye" main className="stand" count={left.length ? `${left.length} left` : undefined}
        help="One film at a time. Say what it is: a mark, words if you like, then Send."
        actions={<>
          {judged && <OpenLink thing={fileThing(judged)} className="button">The talk</OpenLink>}
          {thing && index.shot(thing) && <Link className="button" to={`/shot/${encodeURIComponent(thing)}`} title="Everything about this shot: all versions and all talk">Open the shot</Link>}
        </>}>
        <UndoLine index={index} steering={steering} />
        <BetLine film={film} at={choiceShot && choice ? { shot: choiceShot, ts: choice.ts } : undefined} />
        {body}
      </Panel>
      <About film={film} index={index} thing={thing} />
    </div>
  );
}
