/**
 * One answer from the phone, written where the crew looks. The same answer sent twice is written once. Where the same
 * thing was judged elsewhere since the tap, the phone's answer is kept as a note and changes nothing. Nothing is lost.
 */
import { ID, pages, DIR } from '../../shared/folders.ts';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { aboutLine, decides, judgedLine, noneLine, pickedLine, wordsLine } from '../../../core/formats/answers.ts';
import { pictureMarks } from '../../../core/formats/marks.ts';
import { drawnLine } from '../../../core/formats/answers.ts';
import { markLine, onOptionLine } from '../../shared/drawn.ts';
import type { Again } from '../../shared/said.ts';
import { readLines } from '../../shared/strokes.ts';
import type { Drawn, DrawnFrame, Reply } from '../../shared/types.ts';
import { GRADES, type Grade } from '../../../core/formats/verdicts.ts';
import { GREEN_WORDS } from '../../shared/green.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { offeredThen } from '../../../core/rules/choices.ts';
import { GREENS } from '../../../core/formats/timeline.ts';
import { seenAsShots } from '../../../core/rules/shots.ts';
import { sent as sentOf } from '../../../core/formats/sent.ts';
import { filmTree } from '../read/film-tree.ts';
import { readNotes } from '../read/notes.ts';
import { readQuestions } from '../read/questions.ts';
import { withAnswer } from '../../../core/formats/questions.ts';
import { flat, unix } from '../../../core/formats/text.ts';
import { readVerdictPage } from '../read/verdicts.ts';
import { finishWord } from './finish.ts';
import { addMarked } from './marked.ts';
import { keepLedger, ledger, oneAtATime, type Ledger } from '../store/once.ts';
import { changePage, TEXT } from '../../../core/store/page.ts';
import { layPictures, pictureIds } from './pictures.ts';
import { clockText } from '../../../core/formats/times.ts';
import { addNote, closeGreenNotes } from './notes.ts';
import { Refused } from '../../../core/refused.ts';
import { changeTimeline, hasTimeline, lightOn } from './timeline.ts';
import { giveVerdict } from './verdict.ts';
import { verdictsOf } from '../../../core/production.ts';

const no = (why: string): never => { throw new Refused(why); };
const id = (v: unknown) => (typeof v === 'string' && v.length <= 120 && ID.test(v) ? v : no('that is not the name of a thing'));
const file = (v: unknown) => (typeof v === 'string' && kindOf(v) && !v.includes('..') && !/^([/\\]|[a-z]:)|[`|\n]/i.test(v)
  ? v : no('that is not a picture, a film or a sound of this film'));
const one = <T>(v: unknown, of: readonly T[]) => (of.includes(v as T) ? (v as T) : no('no such answer'));
const count = (v: unknown) => one(v, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
const grade = (v: unknown) => one(v, GRADES);
const place = (v: unknown) => (typeof v === 'string' && /^[\w-]+$/.test(v) ? v : 'film');
const list = (v: unknown): any[] => (Array.isArray(v) && v.length <= 9 ? v : no('that is not a list of options'));

/** A whole card of options: each number once, marked or left alone; with no mark at all there must be words. */
function cardOf(data: any, said: boolean, drawn: Drawn[]) {
  const marks = list(data.marks).map((m) => ({ n: count(m?.n), file: file(m?.file), grade: grade(m?.grade) }));
  const left = list(data.left).map(count);
  const numbers = [...marks.map((m) => m.n), ...left];
  if (!numbers.length || numbers.length > 9 || new Set(numbers).size < numbers.length) no('each option stands once on its card');
  if (!marks.length && !said && !drawn.length) no('nothing is marked and nothing is said');
  if (drawn.some((d) => !numbers.includes(d.n!))) no('that drawing is on no option of the card');
  return { kind: 'marks' as const, shot: id(data.shot), place: place(data.place), marks, left };
}

const short = (v: unknown) => (typeof v === 'string' && v.length <= 4000 ? v : no('that is not a word of theirs'));
/** Which word is meant. */
const again = (v: any): Again => ({
  page: typeof v?.page === 'string' && /^[\w-]+$/.test(v.page) ? v.page : no('no such page'),
  when: short(v.when), key: short(v.key), said: short(v.said),
});

/** A pick that was not made is allowed where words or a drawing stand in its place; it is never made up. */
const picked = <K extends string, T>(key: K, v: unknown, read: (v: unknown) => T, said: boolean): { [k in K]?: T } =>
  (v === undefined || v === null ? (said ? {} : no('nothing is picked and nothing is said')) : { [key]: read(v) }) as { [k in K]?: T };

const picture = (v: unknown) => (kindOf(file(v)) === 'image' ? (v as string) : no('that is not a picture'));

/** The pictures they sent with it, by their ids. */
const sent = (v: unknown): { pictures?: string[] } => {
  const pictures = pictureIds(v);
  return pictures.length ? { pictures } : {};
};

/** What they drew on the pictures of a card. `one`: the one file the answer is on. */
function drawnOn(data: any, one?: string): Drawn[] {
  if (data.drawn === undefined) return [];
  const drawn = list(data.drawn).map((d): Drawn => ({
    id: typeof d?.id === 'string' && /^[\w-]{6,60}$/.test(d.id) ? d.id : no('a drawing has an id'), file: picture(d.file),
    ...(d.n === undefined ? {} : { n: count(d.n) }), lines: readLines(d.lines) ?? no('those are not lines on a picture'), words: flat(short(d.words ?? '')), ...sent(d.pictures),
  }));
  if (drawn.some((d) => !d.lines.length && !d.words && !d.pictures)) no('nothing is drawn and nothing is said');
  if (one !== undefined && (drawn.length > 1 || drawn.some((d) => d.file !== one))) no('that drawing is on another picture');
  return drawn;
}
const its = (drawn: Drawn[]) => (drawn.length ? { drawn } : {});

/** One frame of a film, or a picture, with their lines on it; with no line at all there must be words. */
function frameOn(data: any, said: boolean): { frame?: DrawnFrame } {
  if (data.frame === undefined) return {};
  const lines = readLines(data.frame?.lines) ?? no('those are not lines on a frame');
  const { second } = data.frame;
  const ofPicture = kindOf(file(data.file)) === 'image' && second === undefined;
  if (!ofPicture && (typeof second !== 'number' || !(second >= 0 && second < 100_000) || kindOf(data.file) !== 'video')) no('that is not a frame of a film');
  if (!lines.length && !said) no('nothing is drawn and nothing is said');
  return { frame: ofPicture ? { lines } : { second, lines } };
}

/** What was sent, checked field by field. */
export function readAnswer(data: any, now = Date.now()): Reply {
  const words = typeof data?.words === 'string' ? flat(data.words) : '';
  if (words.length > 4000) no('that is longer than 4000 signs');
  if (typeof data?.id !== 'string' || !/^[\w-]{6,60}$/.test(data.id)) no('an answer has an id');
  if (!Number.isFinite(data.at) || data.at <= 0) no('an answer has its time');
  const withIt = sent(data.pictures);
  const said = !!words || !!withIt.pictures;
  const base = { id: data.id as string, at: Math.min(now, data.at as number), card: String(data.card ?? ''), title: flat(String(data.title ?? '')).slice(0, 200), words, ...withIt,
    ...(data.writing && words ? { writing: true } : {}) };
  switch (data.kind) {
    case 'verdict': {
      const drawn = drawnOn(data, data.file);
      return { ...base, ...its(drawn), kind: 'verdict', file: file(data.file), thing: id(data.thing), ...picked('grade', data.grade, grade, said || !!drawn.length),
      place: place(data.place), ...(Number.isFinite(data.second) ? { second: data.second as number } : {}) };
    }
    case 'marks': {
      const drawn = drawnOn(data);
      return { ...base, ...its(drawn), ...cardOf(data, said, drawn) };
    }
    case 'pick': return { ...base, kind: 'pick', shot: id(data.shot), file: file(data.file), n: count(data.n), of: count(data.of) };
    case 'none': return { ...base, kind: 'none', shot: id(data.shot), of: count(data.of) };
    case 'green': return { ...base, kind: 'green', shot: id(data.shot), ...picked('value', data.value, (v) => one(v, GREENS), said) };
    case 'question': {
      const drawn = drawnOn(data, data.drawn?.[0]?.file);
      return { ...base, ...its(drawn), kind: 'question', question: id(data.question),
        ...picked('choice', data.choice, (v) => one(v, [1, 2] as const), said || !!drawn.length) };
    }
    case 'finish': return { ...base, kind: 'finish', words: said ? words : no('there are no words'),
      ...(typeof data.of === 'string' ? { of: id(data.of) } : { ref: again(data.ref) }) };
    case 'note': return { ...base, kind: 'note', thing: id(data.thing), ...(data.file ? { file: file(data.file) } : {}),
      words: said || data.frame ? words : no('the note is empty'), ...frameOn(data, said) };
    default: return no('no such answer');
  }
}

const text = (root: string, rel: string): string => {
  try { return unix(readFileSync(join(root, rel), 'utf8')); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw e;
  }
};
/** `a`: the answer, whose pictures go with the line. */
const note = (root: string, a: Pick<Reply, 'pictures'>, thing: string, words: string, about?: string, second?: number) =>
  addNote(root, { id: thing, words, file: about, named: !!about, second, pictures: a.pictures });
/** The options of this shot's choice, as it stood when they tapped. */
const optionsOf = (root: string, shot: string, at: number) =>
  offeredThen(seenAsShots(filmTree(root)), sentOf(text(root, pages.sent)), shot, clockText(new Date(at)));
/** The note that answers a choice: it names the files of all its options, so that each reader knows them answered. */
const answerNote = (root: string, a: Pick<Reply, 'pictures'>, shot: string, words: string, files: string[]) =>
  addNote(root, { id: shot, words, files, pictures: a.pictures }, new Date(), true);
const why = (head: string, words: string) => (words ? `${head}: ${words}` : head);
const EARLIER = 'Answered earlier on the phone';

const judgedSince = (root: string, place: string, work: string, at: number) =>
  readVerdictPage(place, text(root, verdictsOf({ paths: DIR }, place))).items.some((v) => v.file === work && v.ts > at);
const decidedSince = (root: string, shot: string, at: number) =>
  readNotes(text(root, pages.notes)).items.some((n) => n.id === shot && n.ts > at && decides(n.words));

/** A line with their drawing beside it. */
const drew = (root: string, a: Pick<Reply, 'at' | 'words' | 'pictures'>, d: Drawn, thing: string, line: string) =>
  addMarked(root, { id: d.id, at: a.at, thing, file: d.file, words: a.words, line, frame: { lines: d.lines }, pictures: a.pictures });

async function verdict(root: string, a: Extract<Reply, { kind: 'verdict' }>) {
  const [on] = a.drawn ?? [];
  if (!a.grade && on) return drew(root, a, on, a.thing, drawnLine(a.words));
  // Words and no mark: a note on the film, and no verdict.
  if (!a.grade) return note(root, a, a.thing, wordsLine(a.words), a.file, a.second);
  const places = [a.place, 'film'];
  let gone = false;
  try { statSync(join(root, a.file)); } catch { gone = true; }
  if (gone || places.some((p) => judgedSince(root, p, a.file, a.at))) {
    const line = why(`${EARLIER}: ${a.grade}`, a.words);
    return on ? drew(root, a, on, a.thing, line) : note(root, a, a.thing, line, a.file);
  }
  // Their words belong to the drawing: they stand with it in the note alone, as those on a card of options do.
  if (on) {
    const wrote = await drew(root, a, on, a.thing, markLine(a.grade, a.words));
    await giveVerdict(root, { file: a.file, kind: a.place, grade: a.grade, words: '', title: a.title, about: '' });
    return wrote;
  }
  await giveVerdict(root, { file: a.file, kind: a.place, grade: a.grade, words: a.words, title: a.title, about: '', thing: a.thing, pictures: a.pictures });
  const entry = readVerdictPage(a.place, text(root, verdictsOf({ paths: DIR }, a.place))).items.find((v) => v.file === a.file);
  return entry && { page: a.place, when: entry.when, key: a.file, said: entry.words };
}

async function choose(root: string, a: Extract<Reply, { kind: 'pick' | 'none' }>) {
  const line = a.kind === 'pick' ? pickedLine(a.n, a.of, a.words) : noneLine(a.of, a.words);
  const work = a.kind === 'pick' ? a.file : undefined;
  if (decidedSince(root, a.shot, a.at)) return note(root, a, a.shot, `${EARLIER}: ${line}`, work);
  if (a.kind === 'pick' && hasTimeline(root)) await changeTimeline(root, { op: 'pick', id: a.shot, path: a.file });
  // The picked one first: a reader that shows one file of a note shows that one.
  return answerNote(root, a, a.shot, line, [...(work ? [work] : []), ...optionsOf(root, a.shot, a.at)]);
}

/** The verdict that stands on a film: the newest on the page of its place or of the whole film. */
const verdictOn = (root: string, place: string, work: string) => [place, 'film']
  .flatMap((p) => readVerdictPage(p, text(root, verdictsOf({ paths: DIR }, p))).items.filter((v) => v.file === work))
  .sort((a, b) => b.ts - a.ts)[0];

/**
 * One option's mark, as a verdict without words. A grade that stands already is not written again: it was there before
 * the card, or an earlier try at this answer wrote it and then failed.
 */
async function mark(root: string, a: Extract<Reply, { kind: 'marks' }>, m: { n: number; file: string; grade: Grade }) {
  const stands = verdictOn(root, a.place, m.file);
  if (stands?.grade === m.grade) return;
  let gone = false;
  try { statSync(join(root, m.file)); } catch { gone = true; }
  if (gone || (stands && stands.ts > a.at)) return note(root, {}, a.shot, `${EARLIER}: ${m.grade}`, m.file);
  await giveVerdict(root, { file: m.file, kind: a.place, grade: m.grade, words: '', title: `${a.title}: option ${m.n}`, about: '' });
}

/** The verdicts first and the one note last: the note is what takes the card away. Their words are in the note alone. */
async function card(root: string, a: Extract<Reply, { kind: 'marks' }>) {
  const drawn = a.drawn ?? [];
  const line = a.marks.length ? judgedLine(a.marks, a.left, a.words)
    : aboutLine(a.left.length, a.words || (drawn.length ? `a drawing on option ${drawn.map((d) => d.n).join(' and ')}` : 'a picture'));
  for (const d of drawn) await drew(root, { at: a.at, words: d.words, pictures: d.pictures }, d, a.shot, onOptionLine(d.n!, d.words));
  if (decidedSince(root, a.shot, a.at)) return note(root, a, a.shot, `${EARLIER}: ${line}`);
  for (const m of a.marks) await mark(root, a, m);
  return answerNote(root, a, a.shot, line, [...optionsOf(root, a.shot, a.at), ...a.marks.map((m) => m.file)]);
}

async function green(root: string, a: Extract<Reply, { kind: 'green' }>) {
  // Words and neither yes nor no: the light stays as it was.
  if (!a.value) return note(root, a, a.shot, wordsLine(a.words));
  const now = lightOn(root, a.shot);
  const line = why(GREEN_WORDS[a.value], a.words);
  // A card for an idea stands only while it has no light: one that is there now was given elsewhere, meanwhile.
  if (now && now !== a.value) return note(root, a, a.shot, `${EARLIER}: ${line}`);
  await closeGreenNotes(root, a.shot);
  // Without a timeline the note itself is the light.
  if (!hasTimeline(root)) return note(root, a, a.shot, line);
  await changeTimeline(root, { op: 'green', id: a.shot, value: a.value });
  if (a.words || a.pictures) return note(root, a, a.shot, line);
}

async function question(root: string, a: Extract<Reply, { kind: 'question' }>) {
  const [on] = a.drawn ?? [];
  const say = (thing: string, line: string) => (on ? drew(root, a, on, thing, line) : note(root, a, thing, line));
  const page = text(root, pages.questions);
  const q = readQuestions(page).items.find((x) => x.id === a.question);
  if (!q) return say('film', why(`${EARLIER}: answer ${a.choice ?? 'in words'} to ${a.question}`, a.words));
  const chosen = a.choice ? q.answers[a.choice - 1].text : undefined;
  const line = chosen ? why(`Answered "${q.question}": ${chosen}`, a.words) : on ? drawnLine(a.words, q.question) : wordsLine(a.words, q.question);
  if (q.answered && q.answered.ts > a.at) return say(q.about, `${EARLIER}. ${line}`);
  const wrote = await say(q.about, line);
  const said = a.words ? ` "${a.words.replace(/"/g, "'")}"` : on ? ' "a drawing"' : '';
  const pictures = pictureMarks(layPictures(root, q.about, clockText(new Date()), a.pictures));
  const answer = `${a.choice ? `${a.choice} · ${chosen}` : 'in words'}${said} (${clockText(new Date())})`;
  await changePage(join(root, pages.questions), TEXT, (now) => withAnswer(now, q.id, answer, pictures));
  return wrote;
}

type Answered = Exclude<Reply, { kind: 'finish' }>;

/** The thing a word on this answer is about, where it must go into a note of its own. */
const thingOf = (a: Answered) => (a.kind === 'question' ? 'film' : a.kind === 'note' || a.kind === 'verdict' ? a.thing : a.shot);

/** Writes the answer, and says where their words stand. */
async function write(root: string, a: Answered): Promise<Again | undefined> {
  if (a.kind === 'verdict') return verdict(root, a);
  if (a.kind === 'marks') return card(root, a);
  if (a.kind === 'pick' || a.kind === 'none') return choose(root, a);
  if (a.kind === 'green') return green(root, a);
  if (a.kind === 'question') return question(root, a);
  if (a.frame && a.file) return addMarked(root, { ...a, file: a.file, frame: a.frame });
  return note(root, a, a.thing, a.words, a.file);
}

/**
 * More of a word. It goes into its own line; where that line is gone or another, it becomes a line of its own, so that
 * nothing is lost.
 */
async function finish(root: string, a: Extract<Reply, { kind: 'finish' }>, all: Ledger) {
  const first = a.of ? all[a.of] : undefined;
  // The answer it belongs to has not come yet: the phone tries again.
  if (a.of && !first) no('the answer it belongs to is not here yet');
  const done = typeof first === 'object' ? first : undefined;
  const ref = a.ref ?? done?.wrote;
  const thing = done?.thing ?? (ref?.page === 'notes' ? ref.key : 'film');
  // Pictures alone take none of the words away.
  const said = a.words || ref?.said || '';
  if (ref && (await finishWord(root, ref, said, a.writing, layPictures(root, thing, clockText(new Date(a.at)), a.pictures)))) {
    if (done) done.wrote = { ...ref, said };
    return;
  }
  const file = ref && ref.page !== 'notes' ? ref.key : undefined;
  const wrote = await note(root, a, thing, a.words, file);
  if (a.writing) await finishWord(root, wrote, a.words, true);
  if (done) done.wrote = wrote;
}

export function takeAnswer(root: string, data: unknown): Promise<{ done: string }> {
  const a = readAnswer(data);
  return oneAtATime(async () => {
    const all = ledger(root);
    if (!all[a.id]) {
      if (a.kind === 'finish') {
        await finish(root, a, all);
        all[a.id] = Date.now();
      } else {
        const wrote = await write(root, a);
        if (wrote && a.writing) await finishWord(root, wrote, wrote.said, true);
        all[a.id] = { at: Date.now(), thing: thingOf(a), wrote };
      }
      // The answer's own entry, and the one of the answer it goes on.
      await keepLedger(root, { ...(a.kind === 'finish' && a.of ? { [a.of]: all[a.of] } : {}), [a.id]: all[a.id] });
    }
    return { done: a.id };
  });
}
