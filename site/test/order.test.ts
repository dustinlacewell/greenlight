/** Which small picture is made next, and what becomes of one that nobody waits for any more. */
import { describe, expect, it } from 'vitest';
import { line, type Job } from '../server/media/line.ts';
import { AT_ONCE, nextOf, stays, type Wish } from '../server/media/order.ts';

const wish = (key: string, people: number, asked: number, ahead?: number): Wish => ({ key, people, asked, ahead });

describe('the order', () => {
  it('the newest asking first, and all that is asked for before what is made beforehand', () => {
    const row = [wish('old', 1, 1), wish('new', 1, 2), wish('ahead', 0, 0, 99)];
    expect(nextOf(row, [])?.key).toBe('new');
    expect(nextOf(row.slice(2), [])?.key).toBe('ahead');
  });
  it('several at once for people, one at a time beforehand and only while nobody waits', () => {
    const busy = Array.from({ length: AT_ONCE }, (_, i) => wish(`${i}`, 1, i));
    expect(nextOf([wish('a', 1, 9)], busy)).toBeUndefined();
    expect(nextOf([wish('a', 1, 9)], busy.slice(1))?.key).toBe('a');
    expect(nextOf([wish('a', 1, 9)], [wish('b', 0, 0, 1)])?.key).toBe('a');
    expect(nextOf([wish('a', 0, 0, 1)], [wish('b', 0, 0, 2)])).toBeUndefined();
    expect(nextOf([wish('a', 0, 0, 1)], [wish('b', 1, 1)])).toBeUndefined();
  });
  it('beforehand the newest film first', () => expect(nextOf([wish('a', 0, 0, 1), wish('b', 0, 0, 3), wish('c', 0, 0, 2)], [])?.key).toBe('b'));
  it('who is gone leaves nothing behind, unless it is made beforehand', () => {
    expect([wish('a', 0, 5), wish('a', 0, 5, 1), wish('a', 1, 5)].map(stays)).toEqual([false, true, true]);
  });
});

describe('the line', () => {
  /** Jobs that stand still until they are let go, and the order they began in. */
  function bench() {
    const began: string[] = [];
    const open = new Map<string, (good: boolean) => void>();
    const job = (key: string): Job => () => { began.push(key); return new Promise((done) => open.set(key, done)); };
    const end = async (key: string, good = true) => { open.get(key)!(good); await new Promise((done) => setTimeout(done)); };
    return { began, job, end, line: line() };
  }
  it('drops what nobody waits for, keeps what another still waits for', async () => {
    const b = bench();
    for (const key of ['1', '2', '3']) void b.line.ask(key, b.job(key));
    const [left, stayed] = [new AbortController(), new AbortController()];
    const gone = b.line.ask('gone', b.job('gone'), left.signal);
    void b.line.ask('shared', b.job('shared'), left.signal);
    void b.line.ask('shared', b.job('shared'), stayed.signal);
    left.abort();
    expect(await gone).toBe(false);
    await b.end('1');
    await b.end('2');
    expect(b.began).toEqual(['1', '2', '3', 'shared']);
  });
  it('what failed beforehand is not tried again until somebody asks', async () => {
    const b = bench();
    const list = [{ key: 'bad', ahead: 2, job: b.job('bad') }, { key: 'good', ahead: 1, job: b.job('good') }];
    b.line.beforehand(list);
    await b.end('bad', false);
    await b.end('good');
    b.line.beforehand(list.slice(0, 1));
    expect(b.began).toEqual(['bad', 'good']);
    void b.line.ask('bad', b.job('bad'));
    expect(b.began).toEqual(['bad', 'good', 'bad']);
  });
  it('one that is being made beforehand is hurried when somebody asks for it', async () => {
    const all = line();
    let waited = () => false;
    all.beforehand([{ key: 'a', ahead: 1, job: (run) => { waited = () => run.waited; return new Promise(() => {}); } }]);
    expect(waited()).toBe(false);
    void all.ask('a', async () => true);
    expect(waited()).toBe(true);
  });
});
