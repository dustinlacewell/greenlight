/** The boxes of steps in the talk, the meters above the writing box, and quotes in what the patron typed. */
import { describe, expect, it } from 'vitest';
import type { Said } from '../shared/director.ts';
import type { Step } from '../shared/steps.ts';
import { ofFive, ofWeek } from '../src/allowance/gauges.ts';
import { rowsOf } from '../src/director/rows.ts';
import { beginsWords, chosenWindow, ofTalk, tokens, windows } from '../src/talk/room/size.ts';
import { atHand, goesOn, sameSteps, withSteps } from '../src/talk/steps/between.ts';
import { typedOf } from '../src/talk/typed.ts';

const said = (id: string, more: Partial<Said> = {}): Said => ({ id, at: '2027-03-02 14:05', who: 'director', words: `The gull ${id}`, ...more });
const step = (id: string, after?: string, more: Partial<Step> = {}): Step => ({ id, after, at: '2027-03-02 14:05', began: 1000, took: 500, kind: 'command', words: `Runs ${id}`, ...more });
const placed = (talk: Said[], steps: Step[], earlier = false, open = new Set<string>()) => withSteps(talk, rowsOf(talk, open), steps, earlier).map((r) => (r.is === 'steps' ? r.steps.map((s) => s.id).join('+') : r.is));

describe('the boxes of steps', () => {
  const talk = [said('a', { who: 'patron' }), said('b'), said('c')];
  it('stand under the message they follow', () => expect(placed(talk, [step('1', 'a'), step('2', 'a'), step('3', 'c')])).toEqual(['day', 'words', '1+2', 'words', 'words', '3']));
  it('are left out where their message is not here', () => {
    expect(placed(talk, [step('1', 'z')])).toEqual(['day', 'words', 'words', 'words']);
    expect(placed(talk, [step('1')], true)).toEqual(['day', 'words', 'words', 'words']);
    expect(placed(talk, [step('1')])).toEqual(['1', 'day', 'words', 'words', 'words']);
  });
  it('are one where nothing is seen between them', () => {
    const asked = [...talk, said('q', { who: 'site', kind: 'question' }), said('y', { kind: 'answer', to: 'q', yes: true })];
    expect(placed(asked, [step('1', 'q'), step('2', 'y')])).toEqual(['day', 'words', 'words', 'words', 'questions', '1+2']);
    expect(placed(asked.slice(0, 4), [step('1', 'c'), step('2', 'q')], false, new Set(['q']))).toEqual(['day', 'words', 'words', 'words', '1+2']);
  });
  it('keep their name while steps come, so that an open one stays open', () => {
    const keys = [[step('1', 'c')], [step('1', 'c'), step('2', 'c')]].map((s) => withSteps(talk, rowsOf(talk), s, false).at(-1)!.key);
    expect(keys[0]).toBe(keys[1]);
  });
  it('go on only at the foot, and while the director is busy', () => {
    const shown = withSteps(talk, rowsOf(talk), [step('1', 'c')], false);
    expect(goesOn(shown, true)?.steps).toHaveLength(1);
    expect(goesOn(shown, false)).toBeUndefined();
    expect(goesOn(shown.slice(0, -1), true)).toBeUndefined();
  });
  it('say the newest step that runs, and are drawn again only for a change', () => {
    const list = [step('1', 'c', { took: undefined }), step('2', 'c', { took: undefined }), step('3', 'c', { took: undefined, beside: true })];
    expect(atHand(list)?.id).toBe('2');
    expect(sameSteps(list, [...list])).toBe(true);
    expect(sameSteps(list, [...list.slice(0, 2), step('3', 'c', { took: 900 })])).toBe(false);
  });
});

describe('the meters above the writing box', () => {
  it('writes tokens short', () => expect([840, 76_400, 999_600, 1_000_000, 1_240_000].map(tokens)).toEqual(['840', '76k', '1M', '1M', '1.2M']));
  it('is full where the talk is made shorter by itself, and warns before it', () => {
    expect(ofTalk({ used: 75_000, window: 150_000, most: 1_000_000 })).toMatchObject({ used: 50, warns: false, tip: expect.stringContaining('Compacts by itself at\t150k') });
    expect(ofTalk({ used: 130_000, window: 150_000, most: 1_000_000 }).warns).toBe(true);
    expect(ofTalk({ used: 50_000, most: 200_000 })).toMatchObject({ used: 25, warns: false });
    expect(ofTalk({ used: 50_000 }).used).toBeUndefined();
  });
  it('offers no size above what the model holds, and as the last all of it', () => {
    expect(windows(200_000)).toEqual([100_000, 150_000, 200_000]);
    expect(windows(1_000_000).at(-1)).toBe(1_000_000);
    expect(windows()).toHaveLength(6);
    expect(chosenWindow(windows(), 150_000)).toBe(150_000);
    expect(chosenWindow(windows(), 167_000)).toBeUndefined();
  });
  it('says where it begins, and that a new size waits', () => {
    expect(beginsWords({ used: 1, window: 117_000 }, 150_000)).toBe('It begins a little before, at 117k.');
    expect(beginsWords({ used: 1, window: 117_000 }, 300_000)).toContain('Still at 117k');
    expect(beginsWords({ used: 1, window: 167_000, most: 200_000 }, 200_000)).not.toContain('Still');
    expect(beginsWords({ used: 1 }, 150_000)).toBe('');
  });
  const [H, NOW] = [3600_000, new Date(2027, 2, 2, 15, 0).getTime()];
  it('says of the five hours what is used, and warns when they are full before the reset', () => {
    expect(ofFive({ used: 30, resets: NOW + 1.35 * H }, NOW)).toMatchObject({ used: 30, warns: false, tip: 'Five hours\nUsed\t30 %\nEven pace\t73 %\nResets\t4:21\u00a0PM, in 1 h 21' });
    expect(ofFive({ used: 80, resets: NOW + 2.5 * H }, NOW)).toMatchObject({ warns: true, tip: expect.stringContaining('Full at this pace\t3:38\u00a0PM') });
    expect(ofFive({ used: 100, resets: NOW + H }, NOW).tip).toContain('Full\tuntil 4:00\u00a0PM');
  });
  it('is dark where nothing is known', () => {
    for (const g of [ofFive({ used: 80, resets: NOW - H }, NOW), ofFive(undefined, NOW), ofWeek(undefined, NOW), ofTalk()]) expect(g.used).toBeUndefined();
  });
  it('names the day on which the week begins anew', () => {
    expect(ofWeek({ used: 40, resets: NOW + 72 * H }, NOW).tip).toContain('Resets\tFriday 3:00\u00a0PM, in 3 d 0 h');
  });
});

describe('what the patron typed', () => {
  it('sets apart the lines that begin with the sign of a quote', () => expect(typedOf('Look:\n> the first gull\n> the second\n\nWhich one?')).toEqual([{ quoted: false, text: 'Look:' }, { quoted: true, text: 'the first gull\nthe second' }, { quoted: false, text: 'Which one?' }]));
  it('leaves other words as they are', () => expect(typedOf('a > b\n  indented')).toEqual([{ quoted: false, text: 'a > b\n  indented' }]));
});
