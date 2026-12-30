/** The boxes of steps in the talk, the meters above the writing box, and quotes in what the patron typed. */
import { describe, expect, it } from 'vitest';
import type { Said } from '../shared/director.ts';
import type { Step, StepWhole } from '../shared/steps.ts';
import { ofFive, ofWeek } from '../src/allowance/gauges.ts';
import { rowsOf } from '../src/director/rows.ts';
import { beginsWords, chosenWindow, ofTalk, tokens, windows } from '../src/talk/room/size.ts';
import { atHand, goesOn, sameSteps, withSteps } from '../src/talk/steps/between.ts';
import { bareWords, countsOf, kindOf } from '../src/talk/steps/kinds.ts';
import { idIn, memberIn, memberWords, messageIn } from '../src/talk/steps/member.ts';
import { folded, partsOfStep, reasonOf } from '../src/talk/steps/parts.ts';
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

describe('a step beside its sign', () => {
  const bare = (kind: Step['kind'], words: string) => bareWords({ kind, words });
  it('says only what the sign does not, also in older talks', () => {
    expect([bare('command', 'Running: Count the gulls'), bare('command', 'Runs a command: Count the gulls'), bare('command', 'Running greenlight find fog')]).toEqual(['Count the gulls', 'Count the gulls', 'greenlight find fog']);
    expect([bare('read', 'Reads quay/a.md'), bare('write', 'Editing quay/a.md'), bare('look', 'Searching: tide'), bare('maker', 'Gives a maker its work: Paint the quay'), bare('web', 'Searching the web: high tide')]).toEqual(['quay/a.md', 'quay/a.md', 'tide', 'Paint the quay', 'high tide']);
  });
  it('is never without a word', () => expect([bare('command', 'Running a command'), bare('look', 'Looks through the files'), bare('other', 'Works'), bare('other', 'Using Tides'), bare('other', 'Loading skill: knots')]).toEqual(['Command', 'Search', 'Tool', 'Tides', 'Skill: knots']));
  it('is counted with its kind, and no count changes its place while more come', () => {
    const some = [step('1', 'a', { kind: 'read' }), step('2'), step('3')];
    expect(countsOf(some).map((c) => c.words)).toEqual(['1 file read', '2 commands']);
    expect(countsOf([...some, step('4', 'a', { kind: 'look' })]).slice(0, 2)).toEqual(countsOf(some));
  });
});

describe('a step that has to do with one of the crew', () => {
  const names = { light: 'Light', sound: 'Sound' };
  it('names the departments its order was begun for', () => {
    const asked = 'First run `greenlight begin JOB PLACE DEPARTMENT`, that is `greenlight begin wet-wall harbour light sound` and then paint.';
    const member = memberIn({ asked, words: 'Starting agent: Paint the wall' }, names);
    expect(member).toEqual({ job: 'wet-wall', departments: ['light', 'sound'], what: 'Paint the wall' });
    expect(memberWords(member, names)).toBe('Light, Sound');
    expect(memberIn({ asked: 'greenlight begin wet-wall harbour light when the sound is done', words: 'x' }, names).departments).toEqual(['light']);
  });
  it('names the job where no department is known', () => expect(memberWords(memberIn({ asked: 'greenlight begin wet-wall harbour DEPARTMENT', words: 'x' }, names), names)).toBe('wet-wall'));
  it('is known by the id its start answered', () => expect([idIn('Launched.\nagentId: a1b2 (keep it)'), idIn('nothing')]).toEqual(['a1b2', undefined]));
  it('says whom a message goes to and what about, also of a cut one', () => {
    const asked = JSON.stringify({ to: 'a1b2', summary: 'The "wet" wall', message: 'Paint it.\nThen rest.' }, null, 1);
    expect(messageIn(asked)).toEqual({ to: 'a1b2', subject: 'The "wet" wall', text: 'Paint it.\nThen rest.' });
    expect(messageIn(asked.slice(0, -12))).toMatchObject({ to: 'a1b2', text: '' });
    expect(kindOf({ kind: 'other', words: 'Writes to a maker' })).toBe('message');
    expect(partsOfStep({ ...step('1'), kind: 'message', asked, said: 'Queued.' })).toEqual([{ name: 'Input', text: 'Paint it.\nThen rest.' }]);
  });
});

describe('a step laid open', () => {
  const whole = (more: Partial<StepWhole>): StepWhole => ({ ...step('1'), asked: 'ls quay', ...more });
  const names = (more: Partial<StepWhole>) => partsOfStep(whole(more)).map((p) => p.name);
  it('has what came back beside what was asked, and keeps its place while it runs', () => {
    expect([names({ said: 'gull.png' }), names({ said: 'no quay', wrong: true }), names({ took: undefined }), names({})]).toEqual([['Input', 'Output'], ['Input', 'Error'], ['Input', 'Output'], ['Input']]);
    expect(partsOfStep(whole({ took: undefined }))[1]).toMatchObject({ waits: true });
  });
  it('shows a change as before and after', () => {
    expect(partsOfStep(whole({ kind: 'write', asked: 'Take out:\nlow\n\nPut in:\nhigh\ntide', said: 'The file was changed.' }))).toEqual([{ name: 'Before', text: 'low' }, { name: 'After', text: 'high\ntide' }]);
    expect(names({ kind: 'write', said: 'written' })).toEqual(['Input']);
  });
  it('is cut in the middle only where it is very long, and says how much is not shown', () => {
    const lines = Array.from({ length: 100 }, (_, i) => `wave ${i}`);
    expect(folded(lines.slice(0, 28).join('\n'))).toBeUndefined();
    expect(folded(lines.join('\n'))).toEqual({ head: lines.slice(0, 16).join('\n'), tail: lines.slice(-6).join('\n'), more: 'Show 78 more lines' });
  });
  it('says why it failed in one line', () => expect([reasonOf('Exit code 2\n\nError: no such quay\nat line 3'), reasonOf('Exit code 1'), reasonOf('')]).toEqual(['no such quay', 'Exit code 1', 'Failed']));
});

describe('the meters above the writing box', () => {
  it('writes tokens short', () => expect([840, 76_400, 999_600, 1_000_000, 1_240_000].map(tokens)).toEqual(['840', '76k', '1M', '1M', '1.2M']));
  it('is full where the talk is made shorter by itself, and has no pace', () => {
    expect(ofTalk({ used: 75_000, window: 150_000, most: 1_000_000 })).toMatchObject({ used: 50, tip: expect.stringContaining('Auto-compact at\t150k') });
    expect(ofTalk({ used: 130_000, window: 150_000, most: 1_000_000 }).pace).toBeUndefined();
    expect(ofTalk({ used: 50_000, most: 200_000 })).toMatchObject({ used: 25 });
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
    expect(beginsWords({ used: 1, window: 117_000 }, 150_000)).toBe('Starts at about 117k');
    expect(beginsWords({ used: 1, window: 117_000 }, 300_000)).toContain('Still 117k');
    expect(beginsWords({ used: 1, window: 167_000, most: 200_000 }, 200_000)).not.toContain('Still');
    expect(beginsWords({ used: 1 }, 150_000)).toBe('');
  });
  const [H, NOW] = [3600_000, new Date(2027, 2, 2, 15, 0).getTime()];
  it('says of the five hours what is used, and tells when they are full before the reset', () => {
    expect(ofFive({ used: 30, resets: NOW + 1.35 * H }, NOW)).toMatchObject({ used: 30, pace: 'under', tip: 'Five hours\nUnder pace: 30 % used, 73 % would be even\nResets in\t1 h 21 m, 4:21\u00a0PM' });
    expect(ofFive({ used: 80, resets: NOW + 2.5 * H }, NOW)).toMatchObject({ pace: 'over', tip: expect.stringContaining('Full at this pace\t3:38\u00a0PM') });
    expect(ofFive({ used: 100, resets: NOW + H }, NOW).tip).toContain('Full\tuntil 4:00\u00a0PM');
  });
  it('is dark where nothing is known', () => {
    for (const g of [ofFive({ used: 80, resets: NOW - H }, NOW), ofFive(undefined, NOW), ofWeek(undefined, NOW), ofTalk()]) expect(g.used).toBeUndefined();
  });
  it('names the day on which the week begins anew', () => {
    expect(ofWeek({ used: 40, resets: NOW + 72 * H }, NOW).tip).toContain('Resets in\t3 d 0 h, Friday 3:00\u00a0PM');
  });
});

describe('what the patron typed', () => {
  it('sets apart the lines that begin with the sign of a quote', () => expect(typedOf('Look:\n> the first gull\n> the second\n\nWhich one?')).toEqual([{ quoted: false, text: 'Look:' }, { quoted: true, text: 'the first gull\nthe second' }, { quoted: false, text: 'Which one?' }]));
  it('leaves other words as they are', () => expect(typedOf('a > b\n  indented')).toEqual([{ quoted: false, text: 'a > b\n  indented' }]));
});
