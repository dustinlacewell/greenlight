import type { SavedCut } from './cut.ts';
import type { FeedEvent } from './feed.ts';
import type { DirectorLine, ReadMarks } from './notices.ts';
import type { Again } from './said.ts';
import type { Line } from './strokes.ts';
import type { MediaKind } from '../../core/formats/kinds.ts';
import type { Green, ShotState } from '../../core/formats/timeline.ts';
import type { Grade } from '../../core/formats/verdicts.ts';
export type { Again };
/** What the server gives and the page takes. Times are epoch milliseconds, paths are relative to the film's folder. */
type TalkKind = 'patron' | 'director' | 'maker' | 'shown';

export interface Media {
  size: number;
  path: string;
  kind: MediaKind;
  mtime: number;
  shownAt?: number;
  shownNote?: string;
  grade?: Grade;
  /** how long a film of a shot is */
  seconds?: number;
}
/** One line of the director's page of work in hand; `until` only for what is being made. */
export interface NowLine { id: string; words: string; until?: number }
/** A part is absent when the page does not say it in its shape. */
export interface Now { making?: NowLine[]; next?: NowLine[] }
export interface Page { path: string; title: string; text: string; mtime: number; state?: string }
/** Something the patron brought: a picture or a link, a few words, and what it is for. `thing`: a shot, a scene or "film". */
/** `dropped`: taken back with "Not this one". `used`: what the director wrote that the crew did with it. */
export interface Reference {
  page: string; thing: string; line: string; picture?: string; link?: string; ts: number; mtime: number; dropped?: boolean; used?: Use[];
}
export interface Use { words: string; day?: string }
export interface Shot {
  id: string;
  name: string;
  seconds: number;
  /** where it starts in its scene, when they put it somewhere; else it follows the shot before */
  at?: number;
  /** set when the patron put it somewhere else: the scene and place it came from */
  moved?: { from: string; place: number; at?: number };
  state: ShotState;
  line: string;
  green?: Green;
  pick?: string;
  media: Media[];
  best?: Media;
  pages: Page[];
  /** what was made on the way to it and is no version of it, as the crew names it */
  pieces?: Piece[];
  /** the ids of the elements it is made with */
  uses?: string[];
}
export interface Piece { name: string; media: Media[] }
/** A thing that is made better by itself, and that shots and other elements use. */
export interface Element {
  id: string;
  name: string;
  /** the names it had before, newest first */
  was?: string[];
  line: string;
  pick?: string;
  media: Media[];
  best?: Media;
  pages: Page[];
  /** the ids of the elements it is made with */
  uses?: string[];
}
export interface Scene {
  id: string;
  name: string;
  seconds: number;
  domain: string;
  knows: string;
  shots: Shot[];
  shelf: Media[];
  brief?: Page;
  best?: Media;
}
export interface Section { id: string; name: string; scenes: Scene[] }

/** What came of a verdict of theirs: the line the director wrote under it, and when. */
export interface Came { words: string; ts: number }
/** `marked`: the picture of the frame with their drawing on it. */
/** `on`: what the note is on where that is no thing of the film: this site itself. */
export interface NoteMark { on?: string; marked?: string; second?: number; x?: number; y?: number; file?: string; files?: string[]; done: boolean; answer?: string; /** when it was answered, where the line says so */ answered?: number; finished?: string; before?: string }
export interface Entry {
  id: string;
  kind: TalkKind;
  who: string;
  ts: number;
  when: string;
  title?: string;
  body: string;
  file?: string;
  grade?: Grade;
  came?: Came;
  links: string[];
  note?: NoteMark;
  /** what they sent with it */
  pictures?: string[];
  /** set on words of theirs that can be opened and gone on with */
  again?: Again;
}

export interface BoardRow {
  scene: string;
  stage: string;
  who: string;
  began: number;
  limit: number;
  due: string;
  closed: boolean;
}
/** Options of one shot to choose from: films or pictures, numbered as the director numbered them. */
/**
 * `refused`: they want none of them. `several`: they keep more than one (an old answer). `marked`: the card with its
 * four marks was sent since these were shown.
 */
export interface Choice {
  thing: string; ts: number; options: { n: number; note: string; media: Media }[]; refused?: boolean; several?: boolean; marked?: boolean;
}
export interface Waiting { type: 'choice' | 'showing' | 'concept'; title: string; detail: string; file?: string; thing?: string; ts: number }

/** A question the crew put to them (vision/questions.md), still without their answer. */
export interface Ask { id: string; ts: number; question: string; answers: { text: string; more?: string }[]; ours: 1 | 2; about: string; picture?: Media }

/**
 * One answer given on the phone. It is made at the tap, kept in the phone's own storage, and sent until the server
 * says it has it. `id` is what makes the same answer, sent twice, be written once. `at`: the moment of the tap.
 */
/** `writing`: it went while its field was still open: more may follow. `drawn`: what they drew on the pictures of the card (a verdict, options, a question). */
export type Reply = { id: string; at: number; card: string; title: string; words: string; writing?: boolean; drawn?: Drawn[]; pictures?: string[] } & (
  /** no `grade`: words and nothing picked; `second`: where the film stood when they wrote */
  | { kind: 'verdict'; file: string; grade?: Grade; place: string; thing: string; second?: number }
  /** a card of options, whole: a mark on some, `left`: the numbers of those left alone */
  | { kind: 'marks'; shot: string; place: string; marks: { n: number; file: string; grade: Grade }[]; left: number[] }
  /** `pick` and `none`: no page makes them any more; one may still wait in a phone's outbox */
  | { kind: 'pick'; shot: string; file: string; n: number; of: number }
  | { kind: 'none'; shot: string; of: number }
  | { kind: 'green'; shot: string; value?: Green }
  | { kind: 'question'; question: string; choice?: 1 | 2 }
  /** words that came after the answer they belong to was already sent */
  /** `frame`: the note is on this one frame of the film, or on this picture, and may stand without words */
  | { kind: 'note'; thing: string; file?: string; frame?: DrawnFrame }
  /** more of a word that was sent: `of` names the answer it came with, `ref` the word itself */
  | { kind: 'finish'; of?: string; ref?: Again });

/** A film or a sound, as far as the phone must know it before it plays. */
/** `fps`, `frames`: 0 where it has no moving picture. */
export interface FilmInfo { seconds: number; width: number; height: number; sound: boolean; fps: number; frames: number }
export interface Wave { seconds: number; bars: number[] }

/** A picture, a film or a sound they love, as it looked then. `same`: the file still looks so; if not, only its `copy` does. `at`: local time. */
export interface Heart { file: string; at: string; copy?: string; same: boolean }
/** A set and not a toggle. */
export interface HeartRequest { file: string; on: boolean }

/** A film on YouTube. `id` only when it has a YouTube id's shape; `view` as the list says: "unlisted", "private" or nothing. */
export interface OnYoutube { url: string; id?: string; view?: string }

export interface State {
  title: string;
  /** the order and the lengths can be changed here: the production keeps a timeline */
  editable: boolean;
  seconds: number;
  sections: Section[];
  elements: Element[];
  /** the film as its owner puts it together: its own sections, with whole shots in them */
  cut: SavedCut;
  entries: Entry[];
  board: BoardRow[];
  waiting: Waiting[];
  choices: Choice[];
  /** questions to them that have no answer yet */
  asks: Ask[];
  next: string[];
  /** ids of the shots that an effort is making now */
  underWay: string[];
  inHand: string;
  now?: Now;
  dailies: string;
  /** what the board says comes after the scene in hand, in its own words */
  after: string[];
  lastHourGate?: number;
  /** what the patron brought, newest first */
  references: Reference[];
  /** what the patron loves, newest first */
  hearts: Heart[];
  /** what the makers put up on the pieces, and all that was said beneath, oldest first */
  feed: FeedEvent[];
  /** what the director wrote to them on the page "Director" */
  director: DirectorLine[];
  /** what the patron has read of what the bell told */
  bell: ReadMarks;
  /** the films that are on YouTube as they are now, by path; only where the production keeps a list of them */
  youtube?: Record<string, OnYoutube>;
  /** pages or lines that could not be read, one short sentence each */
  unread: string[];
}

export type TimelineOp =
  | { op: 'add'; scene: string; name: string; seconds: number; line: string }
  | { op: 'set'; id: string; name?: string; seconds?: number; line?: string; state?: ShotState }
  | { op: 'addElement'; name: string; line: string }
  /** a new name keeps the old one in `was` */
  | { op: 'setElement'; id: string; name?: string; line?: string; was?: string[] }
  /** what a shot or an element is made with */
  | { op: 'uses'; id: string; elements: string[] }
  | { op: 'dropElement'; id: string }
  /** the undo of dropElement: the entry, its place in the list, and the `uses` it stood in, as they were */
  | { op: 'restoreElement'; element: Record<string, unknown>; index: number; uses: { id: string; elements: string[] }[] }
  | { op: 'move'; id: string; scene: string; index: number; at?: number }
  /** a shot to another second of its scene, inside the free time */
  | { op: 'place'; id: string; at: number }
  /** the order and the starts of a scene's shots, as they were */
  | { op: 'layout'; scene: string; shots: { id: string; at: number | null }[] }
  | { op: 'sceneLength'; id: string; seconds: number }
  | { op: 'green'; id: string; value: Green | null }
  | { op: 'pick'; id: string; path: string | null }
  | { op: 'next'; list: string[] };

/** `named`: the note is about the file as a whole, and says which. */
export interface NoteRequest { id: string; words: string; second?: number; x?: number; y?: number; file?: string; named?: boolean; marked?: string;
  /** the ids of the pictures that go with it */
  pictures?: string[];
  /** the works it is on, where they are more than one */
  files?: string[] }
/** A frame of a film, or a picture (then without a second), with what they drew on it; the words are the note's own. */
export interface DrawnFrame { second?: number; lines: Line[] }
/** A drawing on a picture that goes with the answer to its card. `n`: the option it is on; `words`: those on this drawing alone. `id`: its name, however often it is sent. */
export interface Drawn { id: string; file: string; n?: number; lines: Line[]; words: string; pictures?: string[] }
export interface VerdictRequest { file: string; kind: string; grade: Grade; words: string; title: string; about: string; thing?: string; pictures?: string[] }
/** `to`: a shot, a scene or "film". Either `data` (the picture, base64) or `link`. */
export interface ReferenceRequest { to: string; line: string; data?: string; link?: string; pictures?: string[] }
/** "Not this one" on a reference (`dropped: true`), and its undo. */
export interface TakeBackRequest { page: string; dropped: boolean }
export interface OpResult { inverse: TimelineOp; id: string }
/** What /api/studio gives. */
export type * from './studio-types.ts';
