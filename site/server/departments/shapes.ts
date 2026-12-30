/** What the departments' doors send: shared by the server and by src/departments. */
import type { Grade } from '../../../core/formats/verdicts.ts';
import type { StudioTalk } from '../../shared/types.ts';

export type PartId = 'who' | 'research' | 'handbook' | 'techniques' | 'masters' | 'thinking' | 'tools' | 'work' | 'talks';

export interface Pic { path: string; mtime: number }
/** Where a page named inside another one leads. Written by the server, which knows what stands on the disk. */
export interface Target { path: string; title: string; kind: 'page' | 'picture' }
export type Links = Record<string, Target>;
/** A piece of a page in its writer's words, with where its links lead. */
export interface Said { path: string; text: string; links: Links }

/** `live`: somebody is at it now. `next`: the rung its own journal names. `last`: what it worked on, ended `at`. */
export interface Doing { kind: 'live' | 'next' | 'last'; says: string; at?: number }
export interface Row { id: string; name: string; question: string; picture?: Pic }
export interface AllRooms { rows: Row[]; fields: number; pages: number }

/** One thing it can do, with its best piece and what the patron said of that. `at`: the page that tells how. */
export interface Skill { name: string; more?: string; picture?: Pic; words?: string; grade?: Grade; at?: string }
/** A picture it brought to the others: `row` and `at` lead to the message. */
export interface Bench { picture: Pic; ts: number; says?: string; room: string; day: string; row: string; at: number }
export interface Told { name: string; says: string }
/** Its open argument: two sides, and what happened since. `page`: where it is told at length. */
export interface Quarrel { question?: string; sides: Told[]; since: Told[]; page?: string; pictures?: Pic[] }

export interface FieldName { id: string; name: string; pages: number }
export interface Room {
  id: string; name: string; question: string; owns: string; hands: string;
  doing?: Doing;
  /** the path of its journal; absent where it keeps none */
  journal?: string;
  after?: Said;
  cannot?: Said;
  look?: Said;
  /** one of each field it digs in */
  finds: Find[];
  /** what else its first page says */
  more?: Said;
  /** what it said last to the others */
  says?: Saying;
  /** the one picture it is known by */
  best?: Pic & { words?: string; grade?: Grade; name?: string };
  skills: Skill[];
  bench: Bench[];
  lacks: Told[];
  rung?: string;
  quarrel?: Quarrel;
  counts: Record<Exclude<PartId, 'who'>, number>;
  fields: FieldName[];
}

/** `picture`: a page one can know by a picture. */
export interface PageLine { path: string; title: string; what?: string; picture?: Pic }
export interface Shelf { name: string; pages: PageLine[] }
export interface Shelves { shelves: Shelf[] }
/** The pages one goes through: a part of a department with all its shelves, or a chapter. */
export interface Among extends Shelves { name: string }
export interface Thinking extends Shelves { argument?: Said; journal: boolean }

export interface Find { name: string; says: string; path?: string; /** the name of the field, where finds of several stand together */ field?: string }
export interface FieldCard extends FieldName { finds: Find[] }
/** `across`: there is a page that lays the fields side by side. */
export interface Fields { fields: FieldCard[]; across?: boolean }
export interface Field extends FieldName {
  claim?: { says: string; path: string };
  finds: Find[];
  /** the whole lists of best finds, and how the two researchers judged each other */
  about: PageLine[];
  chapters: Shelf[];
}

export interface Tool { id: string; name: string; what: string; path?: string; picture?: Pic }
export interface ToolShelf { name: string; tools: Tool[] }
export interface Tools { shelves: ToolShelf[] }

export interface Work { path: string; name: string; shot?: { id: string; name: string }; pictures: Pic[]; more: number; pages: PageLine[] }
export interface Works { works: Work[] }
/** What a department said in one stretch of a room's talk. `at`: the number of the message there, for the way to it; `row`: that stretch in History. */
export interface Saying { day: string; row: string; room: string; from: number; to: number; others: string[]; /** how many messages were its own */ count: number; /** the last of them, the newest first */ said: { at: number; ts: number; text: string }[] }
/** `orders`: what the director gave a maker to do, and what came back. */
export interface Talks { says: Saying[]; orders: StudioTalk[] }

export interface Page extends Said {
  title: string; what?: string; mtime: number;
  picture?: Pic;
  /** the pages it stands among */
  among?: Among;
  /** a technique, as something one can look at */
  craft?: Craft;
}

export interface Shown extends Pic { /** the shot it belongs to */ shot?: { name: string; to: string } }
/** `eye`: what it does to who looks. */
export interface Craft { pictures: Shown[]; eye?: string; pieces: Told[]; steps?: { name: string; items: Told[] }; grade?: Grade; words?: string }

export interface Hit { path: string; title: string; place: string; found: string }
export interface Hits { words: string[]; own: Hit[]; research: Hit[]; ownAll: number; researchAll: number }
