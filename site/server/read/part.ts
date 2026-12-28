/** An answer with the mark of what is in it: who has it already is told so in a few bytes. */
import { createHash } from 'node:crypto';

export interface Part { body: string; version: string }
export const part = (value: unknown): Part => {
  const body = JSON.stringify(value);
  return { body, version: createHash('sha1').update(body).digest('hex').slice(0, 16) };
};
