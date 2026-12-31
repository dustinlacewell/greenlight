/** What a command says in the room of a place. */
import { at, talkOf } from '../core/production.ts';
import { addTurn } from '../core/store/talk.ts';
import type { Desk } from './command.ts';

/** Gives the page, from the top. */
export function putInTalk({ production: p, now }: Pick<Desk, 'production' | 'now'>, place: string, who: string, words: string): string {
  const path = talkOf(p, place);
  addTurn(at(p, path), now(), who, words);
  return path;
}
