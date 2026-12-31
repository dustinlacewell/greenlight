/** What History is told: the days, one day in its order, its pictures, and what lies behind one row. Times are epoch milliseconds, a day is "2026-12-28". */
import type { Shot } from './effort.ts';
import type { Grade } from '../../core/formats/verdicts.ts';

/** `room`: a stretch of talk of several departments; `order`: the director and a maker; `made`: pictures nobody told of. */
export type What = 'room' | 'order' | 'said' | 'heart' | 'shown' | 'step' | 'made';

export interface HistoryRow {
  /** its name in the address */
  key: string;
  ts: number;
  end?: number;
  /** new pictures stand by the hour of the last; this is the hour of the first */
  since?: number;
  /** only the day is known */
  hourless?: true;
  what: What;
  who: string;
  /** what it is about, where that has a name of its own */
  name?: string;
  words?: string;
  grade?: Grade;
  /** some of its pictures; `of`: how many there are */
  files: Shot[];
  of?: number;
  /** messages of a talk, or talks of an order to several */
  count?: number;
  places: string[];
  depts: string[];
  /** what they said, by the ids the film has for it */
  entries?: string[];
}

/** A shot or a scene. `scene`: the one it lies in; `to`: its page. */
export interface HistoryPlace { id: string; name: string; scene?: string; to?: string }
export interface HistoryDept { id: string; name: string }

/** A picture, a film or a sound they loved or liked that day. */
export interface Work { file: Shot; name?: string; grade: Grade; row: string }

export interface DayLine { day: string; /** in the feed of a department: how many stand in it */ posts?: number; talks: number; media: number; words: number; faces: Shot[]; /** some of what they loved */ loved: { path: string; name?: string }[] }
export interface HistoryDay { day: string; rows: HistoryRow[]; works: Work[]; places: HistoryPlace[]; depts: HistoryDept[]; media: number; earlier?: string; later?: string }
/** `at`: the hour it was sent or judged that day, where it was made on another. */
export interface DayShot extends Shot { places: string[]; depts?: string[]; at?: number; hourless?: true; /** one of the tries on the way to a work */ try?: true }
export interface HistoryMedia { day: string; media: DayShot[]; places: HistoryPlace[]; depts: HistoryDept[] }

/** A picture named in a message. `gone`: only its name is left; `later`: the file is newer than the message. */
export interface Named { name: string; shot?: Shot; later?: true }
/** `part`: the paragraphs that speak of the file asked about, where that is not all of it; `why`: it brought the file, or a newer one. */
export interface Message { who: string; director?: true; dept?: string; hour: string; ts?: number; text: string; named: Named[]; part?: string; why?: 'brought' | 'newer' }
export interface TalkBehind { key: string; title: string; came?: string }
/** What lies behind a row. */
export interface Behind {
  row: HistoryRow;
  places: HistoryPlace[];
  depts: HistoryDept[];
  messages?: Message[];
  /** the talks of an order that went to several */
  talks?: TalkBehind[];
  /** every picture of it */
  files?: Shot[];
  /** the program that made the work, by its path */
  program?: string;
  /** the talk goes on in these rows, on this day or the one beside it */
  before?: { day: string; key: string };
  after?: { day: string; key: string };
}

const two = (n: number) => String(n).padStart(2, '0');
export function dayOf(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
export function hourOf(ts: number): string {
  const d = new Date(ts);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}
export const isDay = (s: string): boolean => /^\d{4}-\d\d-\d\d$/.test(s);
/** The first moment of a day. */
export const startOf = (day: string): number => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8)).getTime();

/** The row of something they said, in the address: a verdict is numbered by its place in the pages, which moves as they grow. */
export const saidKey = (id: string): string => `said:${id.replace(/^(verdict:[^:]+):\d+:/, '$1:')}`;

/** What they answered to a picture. */
export interface Answer { words?: string; grade?: Grade; ts: number; row: string }
/** One step of a story: a picture or a word of that hour, who brought it, what they said of it, and what the patron answered. */
export interface Beat {
  ts: number;
  hourless?: true;
  who: string;
  words?: string;
  file?: Shot;
  /** it went to the patron */
  sent?: true;
  answers: Answer[];
  /** the row it comes from, and the message of its talk */
  row: string;
  message?: number;
}
/** What happened on one shot in one day. */
export interface Story {
  id: string; name: string;
  /** the scene it lies in, and its page */
  scene?: string; page?: string;
  places: string[]; depts: string[];
  from: number; till: number;
  /** what the patron had said of it before the first step of this day */
  asked?: { day: string; words: string; row: string };
  /** in their order */
  beats: Beat[];
  /** all pictures, films and sounds of it that day, also those without a word */
  media: number;
  /** the stretches of talk about it */
  talks: { row: string; ts: number; who: string; count: number }[];
}
export interface HistoryStories { day: string; stories: Story[]; /** what was worked on without a picture to show */ besides: { name: string; page?: string; words?: string; row: string }[]; depts: HistoryDept[]; earlier?: string; later?: string; /** in the feed of a department: what it learned */ learned?: LookedBack[] }
/** What the feed of one department holds. `posts`: the threads that stand in it, by their ids; `loved`: the newest of its works they loved. */
export interface DeptFeed { days: DayLine[]; posts: string[]; loved: Shot[] }
/**
 * The conversation around one file. `from`: the messages that speak of it; else the talk with the maker who made it
 * (`ordered`: it ran while the file was made); else what its room said meanwhile, which may be of something else.
 */
export interface Around {
  who?: string; dept?: { id: string; name: string };
  place?: { name: string; to?: string };
  made: number;
  from: 'about' | 'order' | 'room' | 'none';
  ordered?: true;
  messages: Message[];
  /** of a talk with a maker: the message that names the file */
  at?: number;
  /** the row of its room's talk, and the message that is meant */
  talk?: { day: string; row: string; message?: number };
  /** what the departments learned from the work on the shot it belongs to */
  learned?: LearnedBy[];
}
/** A page or a tool that changed because of a look-back. `does`: in the look-back's words; `page`: what the site can open of it. */
export interface Changed { path: string; name: string; does?: string; page?: string }
/** One look-back. `said`: its sentence for the patron; an older one has only what it is of. */
export interface LookedBack { path: string; ts: number; said: string; changed: Changed[] }
/** What one department learned from the work on a shot, the newest first. */
export interface LearnedBy { who: string; dept?: string; backs: LookedBack[] }
/** One talk held about a shot or a scene. */
export interface PlaceTalk { day: string; row: string; ts: number; till: number; who: string; words: string }
