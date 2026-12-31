/** What a maker is handed of the board, what its commands say of who it is, and the pace in words. */
import { describe, expect, it } from 'vitest';
import { parseFeed } from '../shared/feed.ts';
import { paceState, paceWords, weekOf } from '../server/news/pace.ts';
import { wanted } from '../../core/rules/pace.ts';
import { namedBy, putAway, runs } from '../server/news/who.ts';
import { newsFor, type Me, type Posted } from '../server/news/words.ts';

const post = (id: string, who: string, words: string, more: Partial<Posted> = {}): Posted =>
  ({ id, ts: 0, who, what: 'post', place: 'sea/wave', words, kind: 'test', links: [], ...more });
const comment = (id: string, who: string, of: string, words: string, more: Partial<Posted> = {}): Posted => post(id, who, words, { what: 'comment', of, kind: undefined, ...more });
const me: Me = { name: 'falls', departments: ['motion'], follows: ['sea/wave'] };
const DEPARTMENTS: Record<string, string> = { glass: 'light', falls: 'motion', bell: 'sound' };
const news = (events: Posted[], heard: string[] = []) => newsFor(events, me, new Set(heard), (who) => DEPARTMENTS[who]);
const lines = (events: Posted[]) => news(events)?.text.split('\n').slice(1);

describe('the news of a shot', () => {
  it('is one line for a post: who, what kind, the sentence, whom it touches, what it asks, the path', () => {
    const film = post('glass-1', 'glass', 'The fall now lands on the second beat.', { file: 'out/fall-2.mp4', touches: ['motion', 'sound'], asks: 'Does the dust fit' });
    expect(lines([film])).toEqual(['Light, new film: "The fall now lands on the second beat." Touches: motion, sound. Asks: Does the dust fit. (glass-1) out/fall-2.mp4']);
    expect(lines([post('glass-2', 'glass', 'An old post says only this much.')])).toEqual(['Light, new test: "An old post says only this much." (glass-2)']);
  });
  it('is the whole message for a call by name or department, from any piece', () => {
    const long = `@motion ${'the rope is too slack at the end. '.repeat(20)}`;
    expect(news([comment('bell-1', 'bell', 'x-1', long, { place: 'land/hill' })])!.text).toContain(`Sound calls you, on land/hill (bell-1, under x-1):\n${long}`);
    expect(news([post('bell-2', 'bell', '@falls look here', { file: 'out/a.png' })])!.text).toContain('@falls look here\nout/a.png');
    expect(news([post('bell-3', 'bell', '@falls-drop look here', { place: 'land/hill' })])).toBeUndefined();
  });
  it('tells nothing of its own, of pieces it does not follow, of what it heard, or of anything else', () => {
    const events = [post('falls-1', 'falls', 'My own post says this much.'), post('bell-1', 'bell', 'Far away something is new.', { place: 'land/hill' }),
      post('bell-2', 'bell', 'This one was heard before.'), { ...post('bell-3', 'bell', ''), what: 'took' as const, of: 'falls-1' }];
    expect(news(events, ['bell-2'])).toBeUndefined();
    expect(news([])).toBeUndefined();
  });
  it('keeps the talk under others short, and gives whole what is said to it or by the patron', () => {
    const events = [post('glass-1', 'glass', 'A first sentence about the glass.'), post('falls-1', 'falls', 'My own post says this much.'),
      comment('bell-1', 'bell', 'glass-1', `It rings. ${'On and on. '.repeat(40)}`), comment('bell-2', 'bell', 'falls-1', 'Too slow by half a beat.'), comment('patron-1', 'patron', 'glass-1', 'Quieter, please.')];
    const text = news(events, ['glass-1'])!.text;
    expect(text).toContain('Sound on Light\'s test: "It rings. On and on.');
    expect(text.split('\n').find((l) => l.startsWith('Sound on'))!.length).toBeLessThan(220);
    expect(text).toContain('Sound answers you, on sea/wave (bell-2, under falls-1):\nToo slow by half a beat.');
    expect(text).toContain('Patron says, on sea/wave (patron-1, under glass-1):\nQuieter, please.');
  });
  it('wakes only for a call by name and for a new film', () => {
    const events = [post('glass-1', 'glass', 'A still of the glass is up.', { file: 'a.png' }), post('glass-2', 'glass', 'A film of the glass is up.', { file: 'a.mp4' }),
      comment('patron-1', 'patron', 'glass-1', 'Quieter, please.'), comment('bell-1', 'bell', 'glass-1', '@motion your turn.')];
    expect(news(events)!.wakes).toEqual(['glass-2', 'bell-1']);
  });
  it('reads whom a post touches from the line as it is written', () => {
    const line = '{"id":"glass-1","when":"2027-03-02T14:00:00","who":"glass","what":"post","words":"w","touches":["motion"],"asks":"a?"}';
    expect(parseFeed(line, [])[0]).toMatchObject({ touches: ['motion'], asks: 'a?' });
  });
});

describe('who a maker is', () => {
  const NOW = 1_000_000_000;
  const bash = (command: string) => [{ tool_name: 'Bash', tool_input: { command } }];
  const began = [{ at: NOW - 30_000, job: 'falls', departments: ['motion'] }, { at: NOW - 3600_000, job: 'old-job', departments: ['sound'] }];
  const nobody = () => undefined;
  it('is told by its own begin, when the list holds it just now', () => {
    expect(namedBy(bash('cd x && greenlight begin falls sea/wave motion'), began, nobody, NOW)).toBe('falls');
    expect(namedBy(bash('grep -r "greenlight begin old-job" .'), began, nobody, NOW)).toBeUndefined();
    expect(namedBy(bash('greenlight begin unknown sea/wave motion'), began, nobody, NOW)).toBeUndefined();
    expect(namedBy([{ tool_name: 'Read', tool_input: { file_path: 'a' } }], began, nobody, NOW)).toBeUndefined();
  });
  it('or by going to sleep, when its page says so just now', () => {
    const asleep = (job: string) => (job === 'bell' ? { since: NOW - 1000, waits: '' } : undefined);
    expect(namedBy(bash('greenlight feed sleep bell sea/wave "the film"'), [], asleep, NOW)).toBe('bell');
    expect(namedBy(bash('echo greenlight feed sleep falls sea/wave'), [], asleep, NOW)).toBeUndefined();
  });
  it('is put away, or its shot closed, as the board says', () => {
    const row = (who: string, stage: string) => ({ scene: 'sea/wave', stage, who, began: 0, limit: 1, due: '', closed: false });
    expect([putAway('falls', [row('falls', 'taken')]), putAway('falls', [row('falls', 'waits')]), putAway('falls', [])]).toEqual([true, false, false]);
    expect([runs(['sea/wave'], [row('a', 'taken'), row('b', 'back')]), runs(['sea/wave'], [row('a', 'taken'), row('b', 'dropped')])]).toEqual([true, false]);
  });
});

describe('the pace as a maker hears it', () => {
  const AT = Date.parse('2027-03-04T12:00:00');
  const week = weekOf('{"week":{"starts":"2027-03-01 12:00","ends":"2027-03-07 12:00","aim":96}}', new Date(AT));
  const plan = (used: number, five?: number) => ({ at: AT, week: { used, resets: AT + 3 * 86400_000 }, ...(five ? { five: { used: five, resets: AT + 3 * 3600_000 } } : {}) });
  it('follows the line of the week, and the five hours go first', () => {
    expect(wanted(week, AT, plan(0).week.resets)).toBe(48);
    expect([paceState(plan(30), week), paceState(plan(50), week), paceState(plan(60), week), paceState(plan(30, 85), week)]).toEqual(['under', 'on', 'over', 'five']);
    expect(paceWords('over', plan(60))).toContain('Begin nothing new');
    expect(paceWords('five', plan(30, 85))).toContain('sleep');
  });
  it('takes the week of the plan where the settings name none', () => {
    expect(Math.round(wanted(weekOf('', new Date(AT)), AT, AT + 3.5 * 86400_000)!)).toBe(48);
  });
  it('reads a time without its year as the command does, and no week from a page that is refused', () => {
    const at = (page: string) => weekOf(page, new Date(AT));
    expect(at('{"week":{"starts":"03-01 12:00","ends":"2027-03-07 12:00"}}')).toEqual(week);
    expect(at('{"week":{"starts":"2027-03-01 12:00","ends":"2027-03-07 12:00","aim":"all"}}')).toEqual({ starts: undefined, ends: undefined, from: 0, aim: 96 });
  });
});
