/** Who works, on what, and what stands on the card. Times are epoch milliseconds. */
export interface Pic { path: string; mtime: number }

export interface CardJob {
  key: string;
  /** what is being made, in the crew's words */
  name: string;
  /** the shot or scene it is for */
  thing?: string;
  /** holds the card since, or stands in line since */
  since: number;
  picture?: Pic;
  /** pictures done, and of how many where that is written down */
  done?: number;
  of?: number;
  /** when it stands, at the pace of its own last pictures */
  ready?: number;
  /** the job noted no picture, and this one is not surely its own */
  guessed?: true;
  /** the maker's row it belongs to */
  maker?: string;
}

export interface Maker {
  key: string;
  dept?: string;
  what: string;
  /** what it must hand over, where that says more */
  hands?: string;
  thing?: string;
  since: number;
  /** its own time is up at; absent where nobody gave it one */
  due?: number;
  /** the last change in its folder; absent where it has none we can see */
  sign?: number;
  picture?: Pic;
  /** its report came back at, and nothing has moved since */
  back?: number;
  /** the talk with the director */
  talk?: { path: string; title: string };
  card?: 'holds' | 'waits';
}

export interface RightNow {
  at: number;
  card: { holder?: CardJob; waits: CardJob[]; /** the last turn ended */ freeSince?: number; /** a program outside the line holds it */ outside?: true };
  makers: Maker[];
}
