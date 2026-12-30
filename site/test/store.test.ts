/** The one way a page is written anew (server/store): its lock, its empty and its broken page, and nobody kept waiting. */
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import type { Door } from '../server/http/guard.ts';
import { letGo, take } from '../../core/store/lock.ts';
import { ledger, ledgerAt, once } from '../server/store/once.ts';
import { changePage, TEXT, type Format } from '../../core/store/page.ts';
import { pages } from '../shared/folders.ts';
import { fixture, PNG } from './fixture.ts';

const longAgo = () => new Date(Date.now() - 99_000);
const leftBehind = (path: string, words = 'fallen') => { writeFileSync(path, words); utimesSync(path, longAgo(), longAgo()); };
const later = (ms: number) => new Promise((r) => setTimeout(r, ms));

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'greenlight-store-')); });

describe('the lock', () => {
  const lock = () => join(dir, 'x.lock');
  it('has one holder, also where one clears and takes between another one\'s look and its clearing', () => {
    leftBehind(lock());
    const b: (string | undefined)[] = [];
    let first = true;
    const now = () => {
      if (first) { first = false; take(lock()); b.push(take(lock())); }
      return Date.now();
    };
    expect([take(lock(), now), take(lock())]).toEqual([undefined, undefined]);
    expect(b[0]).toBeTruthy();
    expect([letGo(lock(), 'somebody else'), existsSync(lock())]).toEqual([false, true]);
    expect([letGo(lock(), b[0]!), existsSync(lock())]).toEqual([true, false]);
  });
  it('takes the empty lock of an older copy for somebody else\'s, until it is dead', () => {
    writeFileSync(lock(), '');
    expect(take(lock())).toBeUndefined();
    utimesSync(lock(), longAgo(), longAgo());
    take(lock());
    expect(take(lock())).toBeTruthy();
  });
  it('is not shut for good by one who fell while clearing', () => {
    leftBehind(lock());
    leftBehind(`${lock()}.clearing`, '');
    expect([take(lock()), take(lock())]).toEqual([undefined, undefined]);
    expect(take(lock())).toBeTruthy();
  });
});

describe('a page', () => {
  const COUNT: Format<number> = { parse: (text) => { if (Number.isNaN(Number(text))) throw new Error('no number'); return Number(text); }, print: String };
  const page = () => join(dir, 'count.md');
  it('is not written while somebody else holds it: the lock is not a thing one may leave out', async () => {
    writeFileSync(page(), '1');
    writeFileSync(`${page()}.lock`, 'another program');
    const waiting = changePage(page(), COUNT, (n) => n + 1);
    await later(150);
    expect(readFileSync(page(), 'utf8')).toBe('1');
    rmSync(`${page()}.lock`);
    expect(await waiting).toBe(2);
    expect(readFileSync(page(), 'utf8')).toBe('2');
    expect(existsSync(`${page()}.lock`)).toBe(false);
  });
  it('that is not there is empty; one that cannot be read is told with its path and stays', async () => {
    expect(await changePage(page(), COUNT, (n) => n + 1)).toBe(1);
    for (const broken of [Buffer.from('one'), Buffer.from([0xff, 0xfe, 0x31])]) {
      writeFileSync(page(), broken);
      await expect(changePage(page(), COUNT, (n) => n + 1)).rejects.toThrow(page());
      expect(readFileSync(page())).toEqual(broken);
    }
    expect(existsSync(`${page()}.lock`)).toBe(false);
  });
  it('is left alone where the change gives back what it was given', async () => {
    await changePage(page(), TEXT, (text) => text);
    expect(existsSync(page())).toBe(false);
  });
  it('an unreadable ledger is never written anew', async () => {
    writeFileSync(join(dir, 'greenlight.json'), '{}');
    await once(dir, 'try-1-abcdef', () => 1);
    writeFileSync(ledgerAt(dir), '{"try');
    await expect(once(dir, 'try-2-abcdef', () => 2)).rejects.toThrow(ledgerAt(dir));
    expect(() => ledger(dir)).toThrow(ledgerAt(dir));
    expect(readFileSync(ledgerAt(dir), 'utf8')).toBe('{"try');
  });
});

describe('the server', () => {
  const f = fixture();
  const door: Door = { port: 0 };
  const server = serve(context(f.root), door, join(f.root, 'page'));
  beforeAll(async () => {
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    door.port = (server.address() as AddressInfo).port;
  });
  afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });

  it('answers another request while it waits for a held page', async () => {
    f.put('studio/output/opening/quay-gate/door.png', PNG);
    const here = `http://127.0.0.1:${door.port}`;
    const lock = join(f.root, `${pages.hearts}.lock`);
    f.put(`${pages.hearts}.lock`, 'another program');
    let done = false;
    const heart = fetch(`${here}/api/heart`, { method: 'POST', body: JSON.stringify({ file: 'studio/output/opening/quay-gate/door.png', on: true }),
      headers: { 'content-type': 'application/json', origin: here } }).finally(() => { done = true; });
    await later(200);
    const began = Date.now();
    expect((await fetch(`${here}/api/state`)).status).toBe(200);
    expect([done, Date.now() - began < 3000]).toEqual([false, true]);
    rmSync(lock);
    expect((await heart).status).toBe(200);
  }, 30_000);
});
