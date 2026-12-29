/** The answers that are made of much reading, each by its address. They are given in a thread beside the server (http/answers.ts). */
import type { State } from '../../shared/types.ts';
import { departmentsAnswer } from '../departments/answer.ts';
import { production } from '../production.ts';
import { betsAnswer } from './bets.ts';
import { effortAnswer } from './effort-facts.ts';
import { historyAnswer } from './history.ts';
import { madeAnswer } from './made.ts';
import { madeListAnswer } from './made-list.ts';
import { playAnswer } from './play.ts';
import { strangerAnswer } from './stranger.ts';
import { studioAnswer, type StudioAnswer } from './studio.ts';

/** `version`: who holds this one already need not be sent it again. */
export interface Reply { status: number; body: string; version?: string }
/** The film as it was last read, and the version of its first part. */
export interface FilmHeld { state: State | undefined; version: string }

const versioned = (part: { body: string; version: string } | undefined, none: string): Reply =>
  (part ? { status: 200, ...part } : { status: 404, body: JSON.stringify({ error: none }) });

function studio(root: string, url: URL): StudioAnswer | Promise<StudioAnswer> {
  const at = url.pathname;
  if (at.startsWith('/api/studio/made/')) return madeAnswer(root, url);
  if (at.startsWith('/api/studio/play/')) return playAnswer(root, url);
  if (at.startsWith('/api/studio/stranger/')) return strangerAnswer(root, url);
  if (at === '/api/studio/bets' && production.extras.bets) return betsAnswer(root, production.extras.bets);
  return studioAnswer(root, url);
}

export async function answerAt(root: string, film: FilmHeld, url: URL): Promise<Reply> {
  const door = url.pathname.split('/')[2];
  if (door === 'history') return versioned(await historyAnswer(root, film.state, url), 'nothing of that name happened on that day');
  if (door === 'departments') return versioned(await departmentsAnswer(root, url), 'there is no such page');
  if (door === 'made-list') return { status: 200, body: JSON.stringify(await madeListAnswer(root, film.version)) };
  if (door.startsWith('studio')) {
    const { status, body } = await studio(root, url);
    return { status, body: JSON.stringify(body) };
  }
  return versioned(await effortAnswer(root, film.state, url), 'there is no such effort');
}
