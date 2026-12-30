/**
 * One panel, three parts: who works, what runs beside them, and what is planned (docs/formats/planned.md).
 * `GET /api/director/at-work` answers an `AtWorkNow`. All times are epoch milliseconds.
 */

import type { When } from '../../core/formats/planned.ts';
import type { Planned } from '../../core/rules/plans.ts';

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
  /** what it did last: only of one whose words on its work nobody told us */
  did?: string;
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

export interface AtWorkNow {
  makers: Maker[];
  running: Runs[];
  planned: Planned[];
  /** nobody hands the planned events out at the moment: why, in one sentence */
  plansRest?: string;
}

/** What the page sends to `POST /api/director/plan-add` and, with an id, `plan-change` (each part may be missing there). */
export interface PlanGiven { title: string; words: string; when: When }
