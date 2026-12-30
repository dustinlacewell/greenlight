/** The settings window: its place in the address, and what the page of the accounts says in each state. */
import { describe, expect, it } from 'vitest';
import type { Account } from '../shared/accounts.ts';
import { settingsIn, withSettings } from '../src/settings/address.ts';
import { answerOf, deedOf, failedWords, nameFrom, readingsOf, stateOf } from '../src/settings/accounts/words.ts';
import { pageOf } from '../src/things/thing.ts';

const HOUR = 3600_000;
const NOW = new Date(2026, 5, 3, 12).getTime();
const one: Account = { id: 'b', name: 'Second', folder: '~/.claude-second', inUse: false, state: 'signed-in' };
const going = { to: 'b', step: 'saving' as const, makers: 0, programs: 0 };

describe('the window in the address', () => {
  it('opens over any page and leaves its address whole when it closes', () => {
    for (const page of ['/director', '/work/a?part=b&keys', '/film?keys']) {
      const open = withSettings(page, 'accounts');
      expect(settingsIn(open)).toBe('accounts');
      expect(settingsIn(page)).toBeUndefined();
      expect(withSettings(open)).toBe(page);
    }
  });
  it('is no part of the page below, which must not be made anew', () => {
    expect(pageOf(withSettings('/film?keys', 'accounts'))).toBe('/film?keys');
  });
});

describe('what an account says', () => {
  it('a switch counts the makers down, then moves, and can be called off only before that', () => {
    expect(stateOf(one, { ...going, makers: 3 })).toBe('Saving: 3 makers left');
    expect(stateOf(one, { ...going, makers: 1 })).toBe('Saving: 1 maker left');
    expect(stateOf(one, { ...going, asked: true, makers: 2 })).toBe('Waits for your answer');
    expect(stateOf(one, { ...going, step: 'moving' })).toBe('Moving');
    expect(deedOf(one, going)).toBe('cancel');
    expect(deedOf(one, { ...going, step: 'moving' })).toBe('moving');
    expect(stateOf({ ...one, id: 'c' }, going)).toBe('Signed in');
  });
  it('the key never promises what cannot be done', () => {
    expect(deedOf({ ...one, inUse: true }, going)).toBe('in-use');
    expect(deedOf({ ...one, state: 'signed-out' })).toBe('sign-in');
    expect(deedOf({ ...one, state: 'gone' })).toBe('gone');
    expect(deedOf(one)).toBe('use');
  });
  it('a failure says which account is still in use', () => {
    expect(failedWords({ accounts: [{ ...one, inUse: true }], failed: 'It did not answer.' })).toBe('It did not answer. Still on Second.');
    expect(failedWords({ accounts: [one] })).toBeUndefined();
  });
  it('a limit that is not known is not shown as empty; one whose time is over is', () => {
    expect(readingsOf(one, NOW).map((r) => r.used)).toEqual([undefined, undefined]);
    const [five, week] = readingsOf({ ...one, limits: { used: 95, resets: NOW + 48 * HOUR, five: { used: 40, resets: NOW - 1 } } }, NOW);
    expect([five.used, five.pace]).toEqual([0, undefined]);
    expect([week.used, week.pace]).toEqual([95, 'over']);
    expect(week.tip).toMatch(/^Week\nOver pace: 95 % used, 71 % would be even\nResets\tFriday /);
  });
});

describe('adding one', () => {
  it('a folder is named after itself', () => {
    expect(nameFrom('C:\\Users\\me\\.claude-second')).toBe('Second');
    expect(nameFrom('"~/.claude_my-work/"')).toBe('My work');
    expect(nameFrom('~/.claude')).toBe('');
    expect(nameFrom('~')).toBe('');
  });
  it('only a found folder can go on the list', () => {
    const good = (['found', 'signed-out', 'missing', 'not-claude', 'on-list'] as const).filter((answer) => answerOf({ answer, folder: '~/x' }).good);
    expect(good).toEqual(['found', 'signed-out']);
  });
});
