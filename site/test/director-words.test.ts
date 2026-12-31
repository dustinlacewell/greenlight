/** The pure parts of the talk with the director: its lines, what is said of a tool, of trouble and of a rule. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Said } from '../shared/director.ts';
import { askAddress, pointIn } from '../src/director/address.ts';
import { namedIn, partsOf, shownIn } from '../src/director/parts.ts';
import { answersWords, busy, joined, live, nowWords, rowsOf, troubleShown, workWords } from '../src/director/rows.ts';
import { nobodyAsked } from '../server/director/claude.ts';
import { directorsEnv } from '../server/director/env.ts';
import { forGood } from '../server/director/for-good.ts';
import { afterCut, endOf, firstWords, handed } from '../server/director/hand.ts';
import { asking, doing, writing } from '../server/director/in-words.ts';
import { cutOff } from '../server/director/keep.ts';
import { masked } from '../server/director/mask.ts';
import { mayNot, type Caller } from '../server/director/may.ts';
import { lineOf, pageOf, readTalk, unanswered } from '../server/director/talk.ts';
import { isLostSession, kindOfError, troubleOf } from '../server/director/trouble.ts';
import { belowTheLine, inItsFolders, instructions, ofThisFilm, ofThisPage } from '../server/director/who.ts';
import { viewed } from './fixture.ts';

const said = (id: string, who: Said['who'], more: Partial<Said> = {}): Said => ({ id, at: '2027-03-02 14:05', who, words: id, ...more });

describe('the lines of the talk', () => {
  it('come back as they were written, also with line breaks, and half a line is left out', () => {
    const one = said('m-1', 'patron', { words: 'one\ntwo {"who":"director"}', on: { thing: 'harbour/first-boat', second: 1.5 } });
    expect(lineOf(one).split('\n')).toHaveLength(2);
    expect(readTalk(`${lineOf(one)}{"id":"m-2","at"\n\nnull\n${lineOf(said('m-3', 'site'))}`)).toEqual([one, said('m-3', 'site')]);
  });
  it('know what has no answer yet; a question of the director is none', () => {
    const talk = [said('a', 'patron'), said('b', 'director'), said('c', 'patron'), said('q', 'director', { kind: 'question' }), said('y', 'patron', { kind: 'answer', to: 'q', yes: true }), said('d', 'patron')];
    expect(unanswered(talk).map((s) => s.id)).toEqual(['c', 'd']);
    expect(unanswered([])).toEqual([]);
  });
  it('are given in pages, the newest first', () => {
    const talk = ['a', 'b', 'c', 'd'].map((id) => said(id, 'patron'));
    expect(pageOf(talk, 2)).toEqual({ said: talk.slice(2), earlier: true });
    expect(pageOf(talk, 2, 'c')).toEqual({ said: talk.slice(0, 2), earlier: false });
    expect(pageOf(talk, 2, 'nobody').said).toEqual([]);
  });
});

describe('what is handed to the director', () => {
  it('says what they point at and where their pictures lie', () => {
    const words = handed(said('Too clean.', 'patron', { on: { thing: 'harbour/first-boat', file: 'studio/output/a.mp4', second: 12.4 }, pictures: ['studio/vision/marks/a.png'] }));
    expect(words).toBe('Too clean.\n\n[They point at harbour/first-boat, `studio/output/a.mp4`, at 12.4 s (0:12.4)]\n\n[They sent a picture. Look at it first: `studio/vision/marks/a.png`]');
  });
  it('shows the moment of a film as a picture', () => expect(handed(said('Here.', 'patron', { on: { file: 'a.mp4', second: 1 } }), 'cache/f.jpg')).toContain('This is that moment as a picture, look at it first: `cache/f.jpg`'));
  it('gives a new one the end of the talk, never more than fits', () => {
    const long = Array.from({ length: 60 }, (_, i) => said(`m-${i}`, 'patron', { words: 'stone '.repeat(100) }));
    expect(endOf(long).length).toBeLessThan(12_001);
    expect(endOf([said('early', 'patron'), said('m', 'director', { words: 'x'.repeat(50_000) })])).toMatch(/early[\s\S]*\(it goes on\)/);
    expect(endOf(long)).toContain('m-59');
    expect(firstWords([], 'x.jsonl')).not.toContain('Another director');
  });
  it('says after a cut who was at work', () => expect(afterCut(['paint the quay'], [])).toContain('paint the quay'));
});

describe('a tool in plain words', () => {
  const root = 'P:\\films\\low-tide';
  it('is one quiet line while it runs', () => {
    expect(doing('Read', { file_path: 'P:\\films\\low-tide\\studio\\a.md' }, root)).toBe('Reading studio/a.md');
    expect(doing('Bash', { command: 'cd x && greenlight find fog' }, root)).toBe('Running greenlight find fog');
    expect(doing('Unheard', {}, root)).toBe('Using Unheard');
  });
  it('is asked for with all that will be done, and names what lies outside', () => {
    const command = `echo ${'x'.repeat(5000)}; rm y`;
    expect(asking({ tool: 'Bash', input: { command, description: 'Say x' }, root })).toEqual({ words: 'The director wants to run a command: Say x', detail: command });
    expect(asking({ tool: 'Bash', input: { command: 'cat a' }, root, maker: true, outside: 'C:/secret' })).toEqual({ words: 'An agent wants to run a command', detail: 'cat a\n\nIt reaches: C:/secret' });
    expect(asking({ tool: 'Bash', input: { command: 'a', dangerouslyDisableSandbox: true }, root }).detail).toContain('without the sandbox');
    expect(asking({ tool: 'mcp__post__send', input: { to: 'x' }, root }).detail).toContain('"to"');
  });
  it('shows signs that hide or turn the text around', () => {
    expect(asking({ tool: 'Bash', input: { command: 'a\u202eb\u200bc\u001b[2K' }, root }).detail).toBe('a\\u{202e}b\\u{200b}c\\u{1b}[2K');
  });
});

describe('"and don\'t ask again"', () => {
  const rule = (ruleContent?: string) => ({ type: 'addRules' as const, behavior: 'allow' as const, destination: 'localSettings' as const, rules: [{ toolName: 'Bash', ruleContent }] });
  it('says what it lets through, and holds for this session alone', () => {
    expect(forGood([rule('greenlight find:*')])).toEqual({ words: 'commands that begin with "greenlight find"', rules: [{ ...rule('greenlight find:*'), destination: 'session' }] });
    expect(forGood([{ type: 'setMode', mode: 'acceptEdits', destination: 'session' }])?.words).toContain('deleting');
  });
  it('is not offered for a mode that asks nothing any more, not even beside another rule', () => {
    expect(forGood([])).toBeUndefined();
    for (const mode of ['bypassPermissions', 'dontAsk', 'auto'] as const) expect(forGood([rule('ls'), { type: 'setMode', mode, destination: 'session' }])).toBeUndefined();
  });
});

describe('trouble', () => {
  it('is known by the name or the words Claude Code gives it', () => {
    expect([kindOfError('authentication_failed'), kindOfError('', 'Not logged in · Please run /login'), kindOfError('rate_limit'), kindOfError('unknown', 'connection error'), kindOfError('overloaded'), kindOfError('', 'ERR_MODULE_NOT_FOUND x'), kindOfError('', 'what')])
      .toEqual(['login', 'login', 'limit', 'network', 'busy', 'missing', 'other']);
    expect(isLostSession('No conversation found with session ID: 1')).toBe(true);
  });
  it('says when the plan is free again', () => {
    const now = new Date(2027, 2, 2, 14, 5);
    expect(troubleOf('limit', { now, until: new Date(2027, 2, 2, 18, 0).getTime() }).words).toContain('Resets at 18:00');
    expect(troubleOf('limit', { now, until: new Date(2027, 2, 4, 9, 0).getTime() }).words).toContain('on Thursday 4 March at 09:00');
    expect(troubleOf('limit', { now }).words).toContain('Retry later');
  });
  it('does not call it an end while the director or a maker is at work', () => {
    const trouble = troubleOf('other');
    const maker = { id: 'm', what: 'a lantern', maker: true };
    expect(troubleShown({ state: 'working', atWork: [], asked: [], trouble })).toBeUndefined();
    expect(troubleShown({ state: 'resting', atWork: [maker], asked: [], trouble })?.words).toContain('departments are still at work');
    expect(troubleShown({ state: 'resting', atWork: [], asked: [], trouble })).toBe(trouble);
    expect(troubleShown({ state: 'working', atWork: [], asked: [], trouble: troubleOf('login') })?.kind).toBe('login');
  });
  it('says where to look when its program does not start', () => expect(troubleOf('program').words).toContain('host.log'));
});

describe('who may talk to the director', () => {
  const good: Caller = { writes: true, home: true, password: false, login: false, readonly: false, from: 'same-origin', token: 'abc', right: 'abc' };
  it('is this computer with the token of this start, who has the password, or who came through the login', () => {
    expect(mayNot(good)).toBeUndefined();
    expect(mayNot({ ...good, home: false, password: true })).toBeUndefined();
    expect(mayNot({ ...good, home: false, login: true })).toBeUndefined();
    expect(mayNot({ ...good, writes: false, token: undefined })).toBeUndefined();
  });
  it.each<[string, Partial<Caller>]>([
    ['reading only', { readonly: true }], ['computer itself', { home: false }], ['Load it anew', { token: undefined }], ['Load it anew', { token: 'abd' }], ['Load it anew', { home: false, login: true, token: undefined }], ['another site', { home: false, login: true, from: 'cross-site' }],
    ['another site', { from: 'same-site' }], ['another site', { from: 'cross-site' }], ['computer itself', { home: false, writes: false }],
  ])('else it says why not: %s', (why, change) => expect(mayNot({ ...good, ...change })).toContain(why));
});

describe('what goes on by itself after a cut', () => {
  const words = { id: 'm-000000000001', at: '2027-03-02 14:05', who: 'patron' as const, words: 'Go on' };
  it('is work in hand, a maker at work, or words without an answer in a talk that was going on', () => {
    expect([cutOff({ busy: true }, []), cutOff({ makers: ['a quay'] }, []), cutOff({ session: 's' }, [words])]).toEqual([true, true, true]);
    expect([cutOff({}, []), cutOff({ session: 's', busy: false, makers: [] }, []), cutOff({}, [words])]).toEqual([false, false, false]);
  });
});

describe('what the director\'s program is told', () => {
  it('never holds the site\'s password, nor the marks of the session that started the site', () => {
    const env = { PATH: 'p', GREENLIGHT_PASSWORD: 'x', CLAUDE_CONFIG_DIR: 'c', CLAUDECODE: '1', CLAUDE_CODE_SESSION_ID: 's', CLAUDE_CODE_USE_BEDROCK: '1' };
    expect(directorsEnv(env)).toEqual({ PATH: 'p', CLAUDE_CONFIG_DIR: 'c', CLAUDE_CODE_USE_BEDROCK: '1' });
    expect(directorsEnv({ CLAUDE_CODE_MAX_OUTPUT_TOKENS: '5' })).toEqual({ CLAUDE_CODE_MAX_OUTPUT_TOKENS: '5' });
  });
  it('takes the instructions from below the line of greenlight\'s own page', () => expect(belowTheLine('# For the agent\n\n---\n\nYou direct a film.\n')).toBe('You direct a film.'));
  it('names the folders in which this production keeps its vision and its pictures', () => {
    const paths = { vision: 'film/heart', output: 'made' };
    expect(inItsFolders('Read `studio/vision/the-work.md`; show `studio/output/a.mp4`.', paths)).toBe('Read `film/heart/the-work.md`; show `made/a.mp4`.');
    const told = instructions(tmpdir(), { patron: 'Ada', talk: 't.jsonl', paths, reads: [] });
    expect([told.includes('(made/harbour/'), told.includes('studio/output/')]).toEqual([true, false]);
  });
  it('holds the pages of the film whole, and names one that is not there', () => {
    const told = ofThisFilm([{ path: 'a/now.md', text: '# Now\n\nThe gull waits.\n' }, { path: 'a/gone.md', text: '' }]);
    expect(told).toContain('<page path="a/now.md">\n# Now\n\nThe gull waits.\n</page>');
    expect(told).toMatch(/not there: `a\/gone\.md`/);
    expect(ofThisFilm([])).toBe('');
  });
  it('reads those pages anew at each start, and none from outside the production', () => {
    const root = mkdtempSync(join(tmpdir(), 'told-'));
    writeFileSync(join(root, 'now.md'), 'first');
    const told = () => instructions(root, { patron: 'Ada', talk: 't.jsonl', paths: { vision: 'studio/vision', output: 'studio/output' }, reads: ['now.md', '../out.md'] });
    expect(told()).toContain('first');
    writeFileSync(join(root, 'now.md'), 'second');
    expect(told()).toMatch(/second[\s\S]*not there: `\.\.\/out\.md`/);
    rmSync(root, { recursive: true });
  });
  it('is told whether the patron is asked, and nobody is when they want it so', async () => {
    expect(ofThisPage('Ada', 't')).toContain('a question with yes and no');
    expect(ofThisPage('Ada', 't', false)).toMatch(/never stopped to ask[\s\S]*safety check/);
    expect(ofThisPage('Ada', 't', false)).not.toContain('a question with yes and no');
    expect(await nobodyAsked('Bash', {}, {} as never)).toMatchObject({ behavior: 'deny' });
    const asks = (v: unknown) => viewed({ director: { asks: v } }).asks;
    expect([asks(false), asks(true), asks(undefined)]).toEqual([false, true, true]);
    expect(() => asks('no')).toThrow('director.asks');
  });
  it('takes the pages from the settings, and only paths inside the production', () => {
    const reads = (v: unknown) => viewed({ director: { read_whole: v } }).reads;
    expect(reads(['a/now.md', './c.md'])).toEqual(['a/now.md', 'c.md']);
    expect(() => reads(['../b.md'])).toThrow('director.read_whole');
    expect(reads(undefined)).toEqual([]);
  });
  it('masks what looks like a key', () => {
    expect(masked(`use sk-${'x1'.repeat(12)} now`)).toBe('use (a code) now');
    expect(masked('password=hunter2hunter2 and a tokenring')).toBe('password=(a code) and a tokenring');
  });
});

describe('the talk on the page', () => {
  it('has a day over each day, and a question with its answer in one line', () => {
    const talk = [said('a', 'patron'), said('b', 'patron'), said('q', 'director', { kind: 'question' }), said('y', 'patron', { kind: 'answer', to: 'q', yes: true, words: 'Yes' }),
      said('o', 'director', { kind: 'question' }), said('c', 'director', { at: '2027-03-03 09:00', words: 'See `studio/output/x.mp4`' })];
    const rows = rowsOf(talk, new Set(['o']));
    expect(rows.map((r) => r.is)).toEqual(['day', 'words', 'words', 'questions', 'day', 'words']);
    expect(rows[2]).toMatchObject({ goesOn: true });
    expect(rows[3]).toMatchObject({ list: [{ answer: { words: 'Yes' } }] });
    const [yes, no] = [true, false].map((v) => ({ one: said('q', 'director'), answer: said('y', 'patron', { yes: v }) }));
    expect([answersWords([yes, yes, yes]), answersWords([yes, no, { one: yes.one }])]).toEqual(['3 questions, all approved', '3 questions: 1 approved, 1 denied, 1 unanswered']);
    expect(rows[5]).toMatchObject({ parts: [{ is: 'text' }, { is: 'shown', of: [{ file: 'studio/output/x.mp4' }] }] });
  });
  it('takes each message once', () => expect(joined([said('a', 'patron')], [said('a', 'patron'), said('b', 'site')]).map((s) => s.id)).toEqual(['a', 'b']));
  it('says in one line what goes on', () => {
    const maker = { id: '1', what: 'x', maker: true };
    expect(nowWords({ state: 'resting', atWork: [maker], asked: [] })).toBe('Waiting for 1 agent');
    expect(nowWords({ state: 'working', atWork: [], asked: [] })).toBe('Thinking');
    expect([busy({ state: 'working', atWork: [], asked: [] }), busy({ state: 'working', atWork: [], asked: [{ id: 'q', words: 'w' }] }), busy({ state: 'resting', atWork: [maker], asked: [] }), busy(undefined)]).toEqual([true, false, false, false]);
    expect(nowWords({ state: 'resting', atWork: [], asked: [{ id: 'q', words: 'w' }] })).toBe('Waiting for your answer');
    expect(workWords([maker, { ...maker, maker: false }, { ...maker, maker: false }])).toBe('1 agent, 2 programs running');
  });
  it('has three dots after what goes on, and none after what rests', () => expect(['Thinking', 'Compacting…', 'Ready', 'Asleep'].map(live)).toEqual(['Thinking…', 'Compacting…', 'Ready', 'Asleep']));
  it('shows only pictures and films of the production', () => {
    expect(namedIn('`a/b.png` `../x/c.png` `C:/x/d.png` `/etc/e.png` `notes.md` `a/b.png`')).toEqual(['a/b.png']);
  });
  it('carries what is pointed at in its address', () => {
    const on = { thing: 'harbour/first-boat', file: 'studio/output/a b.mp4', second: 12.4 };
    expect(pointIn(new URL(askAddress(on), 'http://x').searchParams)).toEqual(on);
    expect(pointIn(new URLSearchParams('at=3'))).toBeUndefined();
  });
});

describe('what a message shows', () => {
  const of = (words: string) => partsOf(words).map((p) => (p.is === 'text' ? p.text : p.of));
  it('stands where the director put it, and lines after one another are one group', () => {
    expect(of('Two of them:\n\n![The gull](a/gull.png)\n\n![](a/tilt.mp4#t=12.4)\n\nWhich one?')).toEqual([
      'Two of them:', [{ file: 'a/gull.png', caption: 'The gull', meant: true }, { file: 'a/tilt.mp4', at: 12.4, meant: true }], 'Which one?']);
    expect(shownIn(partsOf('![x](a/b.png) ![y](a/c.png)'))).toEqual(['a/b.png', 'a/c.png']);
  });
  it('takes a line of nothing but names for pictures, and shows what a sentence names at the foot, once', () => {
    expect(of('Look:\n- `a/b.png`, `a/c.png`\nIt is `a/d.mp4`, not `a/b.png`.')).toEqual(['Look:', [{ file: 'a/b.png' }, { file: 'a/c.png' }], 'It is `a/d.mp4`, not `a/b.png`.', [{ file: 'a/d.mp4' }]]);
  });
  it('leaves code alone, and shows nothing from outside the production', () => {
    expect(of('```\n![x](a/b.png)\n`a/b.png`\n```')).toEqual(['```\n![x](a/b.png)\n`a/b.png`\n```']);
    expect(of('![a cat](https://x.y/cat.png)')).toEqual(['a cat `https://x.y/cat.png`']);
    expect(of('![](../b/c.png)')).toEqual(['`../b/c.png`']);
  });
  it('says what it writes while a step is not known yet', () => expect([undefined, 'Bash', 'Write', 'Agent', 'Read'].map(writing)).toEqual(['Writing', 'Writing a command', 'Writing a file', 'Starting an agent', 'Thinking']));
});
