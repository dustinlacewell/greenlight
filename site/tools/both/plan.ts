import { page } from '../../../core/production.ts';
import type { Run, Runs } from './runs.ts';

const DRAWN = 'the ID is drawn at random';
const LINE_ENDS = 'line ends are written one way, as the site writes them';

const runs: Runs = (p, now) => {
  const file = `${p.pages.own}/director/planned.json`;
  const ago = (hours: number): number => +now - hours * 3_600_000;
  const event = (id: string, when: object, more: object = {}) => ({ id, title: `The ${id} — nächtlich`, words: 'Open it.\nTell them the best.', when, from: ago(30), ...more });
  const events = [
    event('p-day', { every: 'day', at: '09:00' }, { last: { at: ago(2), how: 'done' } }),
    event('p-hour', { every: 'hour', minute: 1 }, { last: { at: ago(2), how: 'again', why: 'the limit', late: true }, again: +now + 3_600_000, tried: 1 }),
    event('p-once', { every: 'once', on: '2026-12-02', at: '09:00' }, { last: { at: ago(2), how: 'failed' } }),
    event('p-week', { every: 'week', days: [1, 4], at: '09:00' }, { paused: true, last: { at: ago(2), how: 'handed' } }),
    event('p-over', { every: 'hour', minute: 0 }, { again: ago(1), last: { at: ago(2), how: 'again' }, paused: true }),
    event('p-all', { every: 'week', days: [1, 2, 3, 4, 5, 6, 7], at: '23:59' }),
    event('p-work', { every: 'week', days: [1, 2, 3, 4, 5], at: '00:00' }),
    event('p-three', { every: 'week', days: [2, 3, 7], at: '12:30' }),
    { id: 'p-broken', title: 'no time' }, null, 'words', { id: 'p-moon', title: 't', words: 'w', when: { every: 'moon' }, from: 1 },
  ];
  const laid = { [file]: `${JSON.stringify({ events }, null, 1)}\n` };
  const set = JSON.parse(page(p, 'greenlight.json')) as object;
  const add = (...typed: string[]): Run => ({ typed: ['plan', 'add', ...typed], wanted: { stdout: DRAWN, files: DRAWN } });
  const session = { [`${p.pages.own}/director/session.json`]: '{"session": "s-1"}' };
  const steps = (...all: object[]) => ({ [`${p.pages.own}/director/steps.jsonl`]: `${all.map((s) => JSON.stringify(s)).join('\n')}\nbroken\n5\n[1]\n` });
  const caller = { CLAUDE_CODE_SESSION_ID: 's-1' };
  const call = { id: 'a', kind: 'command', asked: 'cd x &&\n greenlight\n plan add' };
  return [
    { typed: ['plan', 'list'] },
    { typed: ['plan', 'list'], before: { [file]: '{"events": []}' } },
    { typed: ['plan', 'list'], before: { 'greenlight.json': JSON.stringify({ ...set, director: { hour: 'studio/hour.md' } }) } },
    { typed: ['plan', 'list'], before: laid },
    { typed: ['plan', 'list'], before: { 'greenlight.json': JSON.stringify(set), [file]: `﻿${JSON.stringify({ events }, null, 1).replaceAll('\n', '\r\n')}` } },
    { typed: ['plan', 'list'], before: { [file]: '{"events": {}}' } },
    { typed: ['plan', 'list'], before: { [file]: '{"events": [' } },
    { typed: ['plan', 'drop', 'p-day'] },
    { typed: ['plan', 'add', 'x', 'y', '--daily', '09:00'] },
    { typed: ['plan', 'list'], before: laid },
    { typed: ['plan'] },
    { typed: ['plan', 'maybe'] },
    { typed: ['plan', 'add'] },
    { typed: ['plan', 'change'] },
    { typed: ['plan', 'add', 'x', 'y'] },
    { typed: ['plan', 'add', 'x', 'y', '--off'] },
    { typed: ['plan', 'add', 'x', 'y', '--daily', '09:00', '--hourly'] },
    { typed: ['plan', 'add', 'x', 'y', '--daily', '9:00'] },
    { typed: ['plan', 'add', 'x', 'y', '--daily', ''] },
    { typed: ['plan', 'add', 'x', 'y', '--hourly', '60'] },
    { typed: ['plan', 'add', 'x', 'y', '--hourly', '-1'] },
    { typed: ['plan', 'add', 'x', 'y', '--hourly', 'x'] },
    { typed: ['plan', 'add', 'x', 'y', '--once', 'tomorrow'] },
    { typed: ['plan', 'add', 'x', 'y', '--once', '2026-13-01 10:00'] },
    { typed: ['plan', 'add', 'x', 'y', '--once', '2026-12-01 10:00'] },
    { typed: ['plan', 'add', 'x', 'y', '--once', '2026-12-02 15:55'] },
    { typed: ['plan', 'add', 'x', 'y', '--once', '12-20 10:00'] },
    { typed: ['plan', 'add', 'x', 'y', '--once', ''] },
    { typed: ['plan', 'add', 'x', 'y', '--weekly', 'mo,th', '09:00'] },
    { typed: ['plan', 'add', 'x', 'y', '--weekly', 'workdays,mon', '09:00'] },
    { typed: ['plan', 'add', 'x', 'y', '--weekly', ' , ', '09:00'] },
    { typed: ['plan', 'add', 'x', 'y', '--weekly', 'mon', '24:00'] },
    { typed: ['plan', 'add', 'x', 'y', '--weekly', 'mon'] },
    { typed: ['plan', 'add', ' \n ', 'y', '--daily', '09:00'] },
    { typed: ['plan', 'add', 'x', '  ', '--daily', '09:00'] },
    { typed: ['plan', 'add', 'x', '--daily', '09:00'] },
    { typed: ['plan', 'add', 'x'.repeat(121), 'y', '--daily', '09:00'] },
    { typed: ['plan', 'add', 'x', 'y'.repeat(4001), '--daily', '09:00'] },
    add('  The   night\'s\n renders 🙂 ', '\n  Open it. $& "all"\n\n of it  ', '--daily', '09:00'),
    add('🙂'.repeat(120), 'y', '--hourly'),
    add('Once', 'y', '--once', '2027-3-2 4:05'),
    add('Weekly', 'y', '--weekly', 'SUNDAY, mon,monday', '23:00'),
    add('Workdays', 'y', '--weekly', ' Workdays ', '07:30'),
    add('Half past', 'y', '--hourly', '30'),
    { typed: ['plan', 'add', 'x', 'y', '--daily', '09:00'], before: { [file]: JSON.stringify({ events: Array.from({ length: 100 }, (_, k) => event(`p-${k}`, { every: 'hour', minute: 0 })) }) } },
    { typed: ['plan', 'add', 'x', 'y', '--daily', '09:00'], before: { [file]: '[]' } },
    { typed: ['plan', 'change', 'p-none', '--title', 'x'], before: laid },
    { typed: ['plan', 'change', 'p-day'] },
    { typed: ['plan', 'change', 'p-day', 'words'] },
    { typed: ['plan', 'change', 'p-day', '--title', 'The p-day — nächtlich'] },
    { typed: ['plan', 'change', 'p-day', '--title', ''] },
    { typed: ['plan', 'change', 'p-day', '--words', ' '] },
    { typed: ['plan', 'change', 'p-day', '--title', ' Another  title ', '--words', 'Do else.'] },
    { typed: ['plan', 'change', 'p-hour', '--weekly', 'mon,thu', '10:30'] },
    { typed: ['plan', 'change', 'p-once', '--once', '2027-01-01 10:00'] },
    { typed: ['plan', 'change', 'p-broken', '--title', 'still broken'] },
    { typed: ['plan', 'change', 'p-week', '--words', 'a\r\nb'], wanted: { stdout: LINE_ENDS, files: LINE_ENDS } },
    { typed: ['plan', 'pause', 'p-day'], before: laid },
    { typed: ['plan', 'pause', 'p-day'] },
    { typed: ['plan', 'pause', 'p-day', '--off'] },
    { typed: ['plan', 'pause', 'p-day', '--off'] },
    { typed: ['plan', 'pause', 'p-hour'] },
    { typed: ['plan', 'pause', 'p-hour', '--off'] },
    { typed: ['plan', 'pause', 'p-over', '--off'] },
    { typed: ['plan', 'drop', 'p-broken'] },
    { typed: ['plan', 'drop', 'p-week'] },
    { typed: ['plan', 'drop', 'p-week'] },
    { typed: ['plan', 'drop', 'p-day', '--off'] },
    { typed: ['plan', 'drop', 'p-day', 'x', 'y'] },
    // who calls
    { typed: ['plan', 'drop', 'p-day'], before: { ...laid, ...session }, env: caller },
    { typed: ['plan', 'drop', 'p-day'], before: steps({ ...call, took: 3 }), env: caller },
    { typed: ['plan', 'drop', 'p-day'], before: steps(call, { ...call, took: 3 }), env: caller },
    { typed: ['plan', 'drop', 'p-day'], before: steps({ ...call, kind: 'text' }, { id: 'b', kind: 'command', asked: 'greenlight board' }), env: caller },
    { typed: ['plan', 'list'], env: caller },
    { typed: ['plan', 'drop', 'p-day'], before: steps(call), env: caller },
    { typed: ['plan', 'drop', 'p-hour'], env: { CLAUDE_CODE_SESSION_ID: 'another' } },
    { typed: ['plan', 'drop', 'p-once'], before: { [`${p.pages.own}/director/session.json`]: '[1]' }, env: caller },
  ];
};
export default runs;
