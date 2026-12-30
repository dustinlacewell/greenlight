import { describe, expect, it } from 'vitest';
import { any, asksForHelp, flag, helpPage, inWays, maybe, Misused, number, oneOf, option, options, pair, parse, some, whole, word } from '../../../command/args.ts';

const takes = {
  file: word('the film'), grade: maybe('', oneOf(['liked', 'loved'])), rest: any(), about: option('whom', undefined, { shown: 'WHO' }), picture: options(), ownTurns: flag('by itself'),
  moments: option('', whole), hourly: option('', whole, { alone: 0 }), weekly: pair('', { shown: 'DAYS TIME' }),
};
const wrong = (...typed: string[]) => { try { parse(takes, typed); } catch (e) { if (e instanceof Misused) return e.message; throw e; } return 'nothing is wrong'; };

describe('what was typed', () => {
  it('goes to its places and names, whatever the order', () => {
    expect(parse(takes, ['--own-turns', 'a.mp4', '--about', 'sound', 'liked', '--picture=x=1.png', 'b', '--picture', 'y.png', 'c d', '--moments', '3'])).toEqual({
      file: 'a.mp4', grade: 'liked', rest: ['b', 'c d'], about: 'sound', picture: ['x=1.png', 'y.png'], ownTurns: true, moments: 3, hourly: undefined, weekly: undefined,
    });
    expect(parse(takes, ['a'])).toMatchObject({ grade: undefined, rest: [], about: undefined, picture: [], ownTurns: false });
  });
  it('may be a number below nought or a sentence that begins with a line, and anything behind --', () => {
    expect(parse(takes, ['-3', 'liked', '-- so it is', '-', '--', '--about']).rest).toEqual(['-- so it is', '-', '--about']);
    expect(parse({ second: option('', number) }, ['--second', '-.5'])).toEqual({ second: -.5 });
  });
  it('may have one word less, or two', () => {
    expect(parse(takes, ['a', '--hourly', '--weekly', 'mon,tue', '09:00'])).toMatchObject({ hourly: 0, weekly: ['mon,tue', '09:00'] });
    expect(parse(takes, ['a', '--hourly', '20'])).toMatchObject({ hourly: 20 });
  });
  it('may name an option by its beginning, where only one begins so', () => {
    expect(parse(takes, ['a', '--own'])).toMatchObject({ ownTurns: true });
    expect(parse(takes, ['a', '--ab', 'x'])).toMatchObject({ about: 'x' });
  });
  it('leaves enough for the places that must be filled', () => {
    const three = { first: maybe(), all: some(), last: word() };
    expect(parse(three, ['a', 'b'])).toEqual({ first: undefined, all: ['a'], last: 'b' });
    expect(parse(three, ['a', 'b', 'c', 'd'])).toEqual({ first: 'a', all: ['b', 'c'], last: 'd' });
  });
  it('is refused with a reason', () => {
    expect(wrong()).toBe('it lacks FILE');
    expect(wrong('a', 'great')).toBe('grade: `great` is not one of liked, loved');
    expect(wrong('a', '--none')).toBe('it does not know `--none`');
    expect(wrong('a', '-x')).toBe('it does not know `-x`');
    expect(wrong('a', '--about')).toBe('--about takes something behind it: WHO');
    expect(wrong('a', '--about', '--picture', 'x')).toBe('--about takes something behind it: WHO');
    expect(wrong('a', '--moments', '1.5')).toBe('--moments: `1.5` is not a whole number');
    expect(wrong('a', '--own-turns=yes')).toBe('--own-turns takes nothing behind it');
    expect(wrong('a', '--weekly', 'mon')).toBe('--weekly takes two words: DAYS TIME');
    expect(() => parse({ one: word() }, ['a', 'b'])).toThrow('it can do nothing with `b`');
  });
  it('chooses a way with its first word', () => {
    const ways = inWays({ post: { place: word() }, leave: { who: word(), all: flag() } });
    const given = parse(ways, ['leave', 'rope', '--all']);
    expect(given).toEqual({ way: 'leave', who: 'rope', all: true });
    expect(given.way === 'leave' && given.who).toBe('rope'); // the way says which others there are
    expect(() => parse(ways, ['jump'])).toThrow('it does not know `jump`: post, leave');
    expect(() => parse(ways, [])).toThrow('which? post, leave');
    expect(helpPage('feed', 'Words.', ways)).toBe('greenlight feed post PLACE\ngreenlight feed leave WHO [--all]\n\nWords.');
  });
});

it('the help page says how it is called and what needs a word', () => {
  expect(helpPage('try', 'What it is for.', takes)).toBe(`greenlight try FILE [liked|loved] [REST ...] [--about WHO] [--picture PICTURE] ... [--own-turns] [--moments MOMENTS] [--hourly [HOURLY]] [--weekly DAYS TIME]

What it is for.

  FILE         the film
  --about WHO  whom
  --own-turns  by itself`);
  expect([['a', '-h'], ['--help'], ['a', '--', '-h'], ['help']].map(asksForHelp)).toEqual([true, true, false, false]);
});
