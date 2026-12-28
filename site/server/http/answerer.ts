/** A thread of its own that gives the answers of read/doors.ts. It is asked by answers.ts. */
import { inThread } from '../production.ts';
import { workerData } from 'node:worker_threads';
import { join, type Words } from '../../shared/split.ts';
import type { State } from '../../shared/types.ts';
import { answerAt, type FilmHeld } from '../read/doors.ts';
import { forget } from '../read/effort-facts.ts';
import { forgetHistory, topPicture } from '../read/history.ts';
import { helping } from './helping.ts';
import type { Film } from './reader.ts';

export type Asked = { address: string } | { topOf: string };
export type Told = { film: Film } | 'forget';

const root = inThread(workerData);
let film: Film | undefined;
let state: State | undefined;

const parsed = <T>(body: Uint8Array): T => JSON.parse(new TextDecoder().decode(body)) as T;
const held: FilmHeld = {
  /** Read out of its JSON only when an answer needs it. */
  get state() { return (state ??= film && join(parsed<State>(film.first.body), parsed<Words>(film.words.body))); },
  get version() { return film?.first.version ?? ''; },
};

helping(
  (ask: Asked) => ('address' in ask ? answerAt(root, held, new URL(ask.address)) : topPicture(root, ask.topOf)),
  (told: Told) => {
    if (told === 'forget') {
      forget(root);
      forgetHistory(root);
    } else [film, state] = [told.film, undefined];
  },
);
