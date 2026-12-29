/** Judge on the phone: one waiting thing at a time, where you are in the row, and the way back from the last tap. */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Reply, State } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { Bell } from '../bell/Bell.tsx';
import type { Index } from '../film-index.ts';
import { isFrame } from '../markup/sending.ts';
import { giveBack, takeOptions, takeWith } from '../markup/withCard.ts';
import { GREEN_WORDS } from '../ui/green.ts';
import { givePictures, takePictures } from '../pictures/lists.ts';
import { AllJudged } from './AllJudged.tsx';
import { answered, box, newId, sendCard, useBox, wanted } from './box.ts';
import { cardsOf, inTurn, type Card } from './cards.ts';
import { ChoiceCard } from './ChoiceCard.tsx';
import { IdeaCard } from './IdeaCard.tsx';
import { leave } from './motion.ts';
import { GRADES } from './Grades.tsx';
import { JudgeCard } from './JudgeCard.tsx';
import { frameUrl } from './Moments.tsx';
import { QuestionCard } from './QuestionCard.tsx';
import { Icon } from './icons.tsx';
import { Tabs } from './Tabs.tsx';
import { useTurn } from './theatre.ts';
import { UndoBar } from './undo.ts';
import { asideKey, Words, type Given } from './Words.tsx';
import { lastWord, stillNear } from './last.ts';
import { keep, kept } from './kept.ts';
import { sayKey } from './OwnWords.tsx';
import { LastWord } from './LastWord.tsx';

const TOLD = 'greenlight.saidLater';
const SAID = 'Sent in your words';
const DRAWN = 'Sent with your drawing';
const PICTURED = 'Sent with your picture';
/** The one picture an answer to this card is on. */
const pictureOn = (card: Card) => (card.type === 'picture' || card.type === 'question' ? card.media?.path : undefined);

/** which card stood in front, and which were put off, in this tab */
const PLACE = 'greenlight.place';
function place(): { passed: string[]; front?: string } {
  try { return { passed: [], ...JSON.parse(sessionStorage.getItem(PLACE) ?? '{}') }; } catch { return { passed: [] }; }
}
function keepPlace(passed: string[], front?: string) {
  try { sessionStorage.setItem(PLACE, JSON.stringify({ passed, front })); } catch { /* then the first card is in front */ }
}

/** What a tap adds to the base of a reply, and how it is shown back. */
type Tap = { reply: Record<string, unknown> & { kind: Reply['kind'] }; chip: string; icon: Given['icon']; grade?: Given['grade']; picture?: string; hint?: string; said: string;
  about?: Given['about'] };

const still = (card: Card): string | undefined => {
  const media = card.type === 'choice' ? undefined : card.media;
  if (!media || media.kind === 'audio') return undefined;
  return media.kind === 'video' ? frameUrl(media, 1) : thumbUrl(media.path, media.mtime, 780);
};

export function Deck({ film, index, lost }: { film: State; index: Index; lost: boolean }) {
  useBox();
  const turn = useTurn();
  // Kept while the page renews itself, so that the same card stands in front after it.
  const [passed, setPassed] = useState<string[]>(() => place().passed);
  const [given, setGiven] = useState<Given & { card: Card }>();
  const [note, setNote] = useState('');
  const [moved, setMoved] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const main = useRef<HTMLElement>(null);
  /** what stands in front leaves to the left, before the next takes its place */
  const out = () => leave(main.current?.querySelector<HTMLElement>(':scope > .after:not(.leaving), :scope > .dcard:not(.leaving)') ?? null);
  const said = useRef(new Map<string, string>());

  const cards = cardsOf(film, index);
  const pending = box.cards();
  const left = inTurn(cards, new Set([...answered, ...pending]), passed);
  // The card in front stays in front: something new from the crew must never slide in under a thumb.
  const front = useRef<string | undefined>(wanted.card || place().front);
  const card = left.find((c) => c.key === front.current) ?? left[0];
  front.current = card?.key;
  useEffect(() => keepPlace(passed, card?.key), [passed, card?.key]);
  wanted.card = '';
  const done = answered.size;
  const total = done + left.length;
  const now = box.held();
  // A frame they drew on has its Undo at its film.
  const held = now && !isFrame(now) ? now : undefined;
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(''), 4000);
    return () => clearTimeout(t);
  }, [note]);

  /** The answer is in the phone's storage before anything else happens; then the ready reasons stand under the finger. */
  function tap(on: Card, { reply, chip, icon, grade, picture, hint, said: line, about }: Tap) {
    // A drawing made before the mark goes with it, and so do the words typed beside it or at the card.
    const { words: before, drawn, pictures } = takeWith(pictureOn(on), kept(sayKey(on.key), ''));
    const whole = { id: newId(), at: Date.now(), card: on.key, title: on.title, words: '', drawn, ...reply } as Reply;
    givePictures(asideKey(on.title), [...(pictures ?? []), ...(takePictures(sayKey(on.key)) ?? [])]);
    if (before.trim()) {
      keep(asideKey(on.title), before);
      keep(sayKey(on.key), '');
    }
    flushSync(() => {
      box.hold(whole);
      answered.add(on.key);
      said.current.set(whole.id, `${line} · ${on.title}`);
      setGiven({ id: whole.id, chip, icon, grade, picture: picture ?? still(on), hint: hint ?? 'Say it or type it.', name: on.title, about, card: on });
      setNote('');
    });
  }
  /** A card of options is whole when it is sent: the next one comes at once, and Undo stands over it for a while. */
  function send(on: Card, reply: Record<string, unknown> & { kind: Reply['kind'] }, typed: string, says: string) {
    const own = takePictures(sayKey(on.key));
    const taken = on.type === 'choice' ? { words: typed, pictures: own, ...takeOptions(on.options) } : takeWith(pictureOn(on), typed, own);
    const line = says === SAID && !taken.words ? taken.drawn ? DRAWN : PICTURED : says;
    const whole = { id: newId(), at: Date.now(), card: on.key, title: on.title, ...taken, ...reply } as Reply;
    out();
    flushSync(() => {
      sendCard(whole);
      said.current.set(whole.id, `${line} · ${on.title}`);
      setMoved(true);
      setNote('');
    });
  }
  function finish(words: string, pictures?: string[]) {
    const { id, card: on } = given!;
    // Sent already, because the page was hidden while they typed: the words follow into the same line.
    box.done(id, on.title, words, pictures);
    out();
    setMoved(true);
    setGiven(undefined);
  }
  function undo() {
    const was = box.undo();
    if (was) {
      giveBack(was);
      answered.delete(was.card);
      front.current = was.card;
      // Words sent alone go back into their field.
      givePictures(sayKey(was.card), was.pictures);
      if (was.words) keep(sayKey(was.card), was.words);
      setPassed((p) => p.filter((k) => k !== was.card));
    }
    setGiven(undefined);
  }
  function later(on: Card) {
    out();
    setPassed((p) => [...p.filter((k) => k !== on.key), on.key]);
    front.current = undefined;
    setMoved(true);
    try {
      if (localStorage.getItem(TOLD)) return;
      localStorage.setItem(TOLD, '1');
    } catch { /* then it is said each time */ }
    setNote('It stays waiting and comes back at the end.');
  }
  const retry = () => { void box.flush(); document.dispatchEvent(new Event('visibilitychange')); };

  function body(on: Card) {
    if (on.type === 'choice') {
      return <ChoiceCard key={on.key} card={on} onDone={(answer, words) => send(on,
        { kind: 'marks', shot: on.thing, place: on.place, ...answer }, words,
        answer.marks.length ? `Sent, ${answer.marks.length} of ${on.options.length} marked` : SAID)} />;
    }
    if (on.type === 'idea') {
      return <IdeaCard key={on.key} card={on} onWords={(words) => send(on, { kind: 'green', shot: on.thing }, words, SAID)}
        onLight={(value) => tap(on, { reply: { kind: 'green', shot: on.thing, value },
        chip: GREEN_WORDS[value], icon: value === 'yes' ? 'check' : value === 'no' ? 'no' : 'today', said: GREEN_WORDS[value] })} />;
    }
    if (on.type === 'question') {
      return <QuestionCard key={on.key} card={on}
        onWords={(words) => send(on, { kind: 'question', question: on.id }, words, SAID)} onChoose={(choice) => tap(on, {
        reply: { kind: 'question', question: on.id, choice }, chip: on.answers[choice - 1].text, icon: 'check', said: on.answers[choice - 1].text })} />;
    }
    return <JudgeCard key={on.key} card={on}
      onWords={(words) => send(on, { kind: 'verdict', file: on.file, place: on.place, thing: on.thing, title: on.verdictTitle }, words, SAID)}
      onGrade={(grade) => {
      const [, label, icon] = GRADES.find((g) => g[0] === grade)!;
      tap(on, { reply: { kind: 'verdict', file: on.file, grade, place: on.place, thing: on.thing, title: on.verdictTitle },
        chip: label, icon, grade, said: label,
        about: { kind: on.type, good: grade === 'loved' || grade === 'liked', film: on.type === 'film' ? on.media.path : undefined } });
    }} />;
  }

  const shown = given ? given.card : card;
  const glow = shown && (shown.type === 'choice'
    ? shown.options[0].media.kind === 'video' ? frameUrl(shown.options[0].media, 1) : undefined : still(shown));
  const at = given ? Math.max(1, done) : Math.min(done + 1, total);
  const count = given ? Math.max(total, at) : total;
  const offline = lost || box.failed();
  const last = lastWord(film.entries);
  return (
    <>
      <main className={`deck${given ? ' writing' : ''}`} ref={main}>
        {glow && <img className="glow" src={glow} alt="" />}
        <header className="count">
          <div className="segs" aria-hidden="true">
            {Array.from({ length: count }, (_, i) => <b key={i} className={i + 1 < at ? 'done' : i + 1 === at && shown ? 'here' : shown ? '' : 'done'} />)}
          </div>
          {!given && left.length > 1 && <button className="later" onClick={() => later(card)}>Later</button>}
          {count > 0 && <span>{shown ? at : count} of {count}</span>}
          {!given && <Bell />}
          {turn && <button className="turn" aria-label="Turn sideways" onClick={turn}><Icon name="full" /></button>}
        </header>
        {offline && (
          <div className="offline" role="status">
            <span>{lost ? 'No connection.' : 'Not sent yet.'} Your answers wait on the phone.</span>
            <button onClick={retry}>Retry</button>
          </div>
        )}
        <UndoBar.Provider value={!given && !note && !held && stillNear(last, Date.now()) ? <LastWord entry={last} slim /> : !given && (note || held) ? (
          <div className="undobar" role="status">
            <span>{note || said.current.get(held!.id) || held!.title}</span>
            {!note && <button onClick={undo}>Undo</button>}
          </div>
        ) : null}>
        {given ? <Words key={given.id} given={given} field={field} onDone={finish} onUndo={undo} />
          : card ? <div key={card.key} className={`dcard${moved ? ' enter' : ''} is-${card.type}`}>{body(card)}</div>
            : <div className="dcard is-done"><AllJudged film={film} index={index} /></div>}
        </UndoBar.Provider>
      </main>
      <Tabs on="judge" />
    </>
  );
}
