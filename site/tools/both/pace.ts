import { page } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const HOUR = 3_600_000;

const runs: Runs = (p, now) => {
  const heard = (ago: number, week: number, five?: number, left = 2 * HOUR): string => JSON.stringify({
    at: +now - ago, week: { used: week, resets: +now + 50 * HOUR }, ...(five === undefined ? {} : { five: { used: five, resets: +now + left } }),
  });
  const allowance = `${p.pages.own}/allowance.json`;
  const set = JSON.parse(page(p, 'greenlight.json')) as object;
  const week = (starts: string, ends: string, more: object = {}): string => JSON.stringify({ ...set, week: { starts, ends, ...more } });
  const day = (k: number): string => new Date(+now + k * 24 * HOUR).toLocaleString('sv').slice(0, 16);
  return [
    { typed: ['pace'], before: { [allowance]: null } },
    { typed: ['pace', '41'] },
    { typed: ['pace', '41'], before: { 'greenlight.json': week(day(-3), day(4)) } },
    { typed: ['pace'] },
    { typed: ['pace', '99.5'] },
    { typed: ['pace', '2.5'] },
    { typed: ['pace', '-3'] },
    { typed: ['pace', 'much'] },
    { typed: ['pace', '1', '2'] },
    { typed: ['pace', '0'], before: { [p.pages.pace]: 'a page without its end' } },
    { typed: ['pace'], before: { [allowance]: heard(60_000, 41) } },
    { typed: ['pace'], before: { [allowance]: heard(60_000, 41, 12) } },
    { typed: ['pace', '12'] },
    { typed: ['pace'], before: { [allowance]: heard(60_000, 80, 93, HOUR) } },
    { typed: ['pace'], before: { [allowance]: heard(60_000, 80, 100, HOUR) } },
    { typed: ['pace'], before: { [allowance]: heard(25 * 60_000, 41) } },
    { typed: ['pace'], before: { [allowance]: '{"at": 3', [p.pages.pace]: null } },
    { typed: ['pace'], before: { 'greenlight.json': week(day(-12), day(-5), { from: 10, aim: 80 }), [allowance]: heard(0, 41, 3) } },
    { typed: ['pace', '7'], before: { [allowance]: null } },
    { typed: ['pace'], before: { 'greenlight.json': JSON.stringify(set), [allowance]: heard(0, 50) } },
  ];
};
export default runs;
