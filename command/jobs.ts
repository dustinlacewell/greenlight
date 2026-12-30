/** How a job in hand stands: asleep, in time, or late. */
import type { Job } from '../core/formats/board.ts';
import { minutesBetween, when } from '../core/formats/times.ts';
import type { Desk } from './command.ts';
import { asleep } from './feeds.ts';

export function standingOf(desk: Pick<Desk, 'production' | 'now'>, job: Job): string {
  const waits = asleep(desk, job.who);
  if (waits !== undefined) return waits ? `, asleep, waits for ${waits}` : ', asleep';
  const began = when(job.began, desk.now());
  const minutes = began ? minutesBetween(began, desk.now()) : 0;
  if (minutes < 0) return `, begins in ${-minutes} minutes`;
  return minutes > job.minutes ? `, LATE by ${minutes - job.minutes} minutes` : `, ${minutes} of ${job.minutes} minutes`;
}
