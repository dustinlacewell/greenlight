/**
 * One panel, three parts: who works, what runs beside them, and what is planned (docs/formats/planned.md).
 * `GET /api/director/at-work` answers an `AtWorkNow`. All times are epoch milliseconds.
 */

export interface Maker {
  /** the one that `stop-one` takes */
  id: string;
  /** the job in plain words */
  what: string;
  /** the name it began its job with; missing: it never began one */
  job?: string;
  /** ids, the leading one first. None: a helper */
  departments: string[];
  since?: number;
  /** what it does right now, in a few words */
  doing?: string;
}

/** `command`: a program the director or a maker left running. `card`: a job in the line of the graphics card. */
export interface Runs {
  id: string;
  kind: 'command' | 'card';
  what: string;
  /** `waits`: for its turn on the card */
  state: 'works' | 'waits';
  since?: number;
  /** 'director', the `id` of a Maker, or, for the card, the name the job was sent under; empty: a maker, it isn't known which */
  whose: string;
  /** `whose` in plain words */
  whoseWords: string;
  /** its output can be read: `GET /api/director/at-work/output?id=…` answers an `Output` */
  output: boolean;
  /** `stop-one` takes its id */
  stops: boolean;
}
export interface Output { text: string; /** there is more before it */ cut: boolean }

/** Monday is 1, Sunday is 7. `at`: "09:00", by the clock of the computer the site runs on. */
export type When =
  | { every: 'once'; on: string; at: string }
  | { every: 'hour'; minute: number }
  | { every: 'day'; at: string }
  | { every: 'week'; days: number[]; at: string };

/** `handed`: the director was given it, and the end of that turn was not seen, or not yet. `done`: that turn has ended. `again`: it broke off, and comes once more. `failed`: it broke off too often, and is not tried again. */
export interface LastRun { at: number; /** the time it was due */ due?: number; how: 'handed' | 'done' | 'again' | 'failed'; /** the site was off when it was due */ late?: boolean; /** why it broke off */ why?: string }

export interface Planned {
  id: string;
  title: string;
  /** what the director should do */
  words: string;
  when: When;
  /** `when` in plain words: "every day at 09:00" */
  whenWords: string;
  /** the next time; missing: paused, or it is over */
  next?: number;
  paused: boolean;
  last?: LastRun;
  /** it stands in the settings of the production (director.hour): it is only shown, and cannot be changed here */
  fixed?: boolean;
}

export interface AtWorkNow {
  makers: Maker[];
  running: Runs[];
  planned: Planned[];
  /** nobody hands the planned events out at the moment: why, in one sentence */
  plansRest?: string;
}

/** What the page sends to `POST /api/director/plan-add` and, with an id, `plan-change` (each part may be missing there). */
export interface PlanGiven { title: string; words: string; when: When }
export const MOST_TITLE = 120;
export const MOST_PLAN_WORDS = 4000;
export const MOST_PLANS = 100;
