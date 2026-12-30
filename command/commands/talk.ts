import { randomBytes } from 'node:crypto';
import { jsonText } from '../../core/formats/json.ts';
import type { Mail, Spoken } from '../../core/formats/outside.ts';
import { strip } from '../../core/formats/text.ts';
import { at } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { QUIET, signed, standing, waiting } from '../../core/rules/outside.ts';
import { appendLine } from '../../core/store/append.ts';
import { isFile } from '../../core/store/files.ts';
import { flag, inWays, maybe, number, option, whole, type Given } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { changeSign, chosen, mailOf, makersOf, MOST, pathOf, sayPart, signOf, wordOf } from '../outside.ts';
import { stopwatch } from '../stopwatch.ts';

const about = `    greenlight talk start                          all you have to know, in parts; the last one gives you a word
    greenlight talk start 2                        the next part
    greenlight talk next --word WORD               what waits for you: words of the patron, the hour, planned events
    greenlight talk next --word WORD --got 17      you have what was handed out up to number 17; what is new after it?
    greenlight talk next --word WORD --wait 210    waits so many seconds until something comes, 75 without it, 210 at most
    greenlight talk say --word WORD "..."          a message on the page "Director"; without "..." it is read from what is piped in
    greenlight talk say --word WORD --last "..."   the same, and your turn is over with it

For a director from outside, which the patron adds as an account and chooses in the settings of the site. What is handed out
comes again until you name it with --got, so nothing is lost where a call breaks off. The word holds for four hours. Without
it nothing is done, and you are handed the first part of what you have to know (docs/formats/outside.md).`;

/** seconds */
const [WAIT, LONGEST, LOOK_EVERY] = [75, 210, .5];

const word = option('the word at the end of the handover', undefined, { shown: 'WORD' });
const got = option('the number of the last that you have', whole, { shown: 'NUMBER' });
const TAKES = inWays({
  start: { part: maybe('', whole, { shown: 'PART' }) },
  next: { word, got, wait: option('', number, { shown: 'SECONDS' }) },
  say: { words: maybe(), word, got, last: flag('your turn is over') },
});
type Call<Way> = Extract<Given<typeof TAKES>, { way: Way }>;

export default command({
  about,
  takes: TAKES,
  async run(desk, args) {
    chosen(desk);
    if (args.way === 'start') return sayPart(desk, args.part ?? 1);
    const is = standing(wordOf(desk), args.word, +desk.now());
    if (is !== 'good') return handOver(desk, `${args.way === 'say' ? 'Nothing was said' : 'Nothing was handed out'}: ${WHY[is]}`);
    return args.way === 'next' ? next(desk, args) : say(desk, args);
  },
});

const WHY = { none: 'you gave no word', old: 'your word has run out', wrong: 'your word is not the one that holds now' };
/** An agent whose memory was cut learns here all it needs, whatever it tries first. */
async function handOver(desk: Desk, why: string): Promise<number> {
  desk.warn(`${why}. Read what follows to its end; the last part gives you a new word.\n`);
  await sayPart(desk, 1);
  return 1;
}

/** What it has not named as received, now or as soon as something comes. */
async function next(desk: Desk, { word, got, wait = WAIT }: Call<'next'>): Promise<number> {
  const clock = stopwatch(desk, Math.min(wait, LONGEST), LOOK_EVERY);
  await changeSign(desk, (sign) => signed(sign, { now: +desk.now(), got }));
  for (;;) {
    const mail = waiting(mailOf(desk), signOf(desk));
    if (mail.length) return hand(desk, mail, word!);
    if (clock.passed() === 0) await changeSign(desk, (sign) => signed(sign, { now: +desk.now(), idle: true }));
    if (clock.isOver()) return nothing(desk, word!);
    await clock.rest();
    chosen(desk);
  }
}
/** As many as fit into one answer, at least one. */
async function hand(desk: Desk, mail: Mail[], word: string): Promise<number> {
  let room = MOST - 1000;
  const now = mail.filter((one, k) => (room -= one.words.length + 20) >= 0 || !k);
  const last = now.at(-1)!.n;
  await changeSign(desk, (sign) => signed(sign, { now: +desk.now(), out: last }));
  desk.say(now.map((one) => `[${one.n}]\n${one.words}`).join('\n\n'));
  desk.say(`\n[Name it with your next call, or it comes again: --got ${last}.${mail.length > now.length ? ' More waits.' : ''} Then: greenlight talk say --word ${word} --got ${last} "...", or greenlight talk next --word ${word} --got ${last}]`);
  return 0;
}
async function nothing(desk: Desk, word: string): Promise<number> {
  const now = +desk.now();
  let ends = false;
  await changeSign(desk, (sign) => {
    ends = sign.quiet !== undefined && now - sign.quiet >= QUIET && !makersOf(desk);
    return { ...signed(sign, { now, idle: true }), ...(ends ? { sent: true as const } : {}) };
  });
  desk.say(ends
    ? 'Nothing for a quarter of an hour. End your work now and stop asking: each call costs you a turn. Your own hourly routine brings you back, or a word of the patron in your own app. The page says that you are away.'
    : `Nothing new. Ask again: greenlight talk next --word ${word}`);
  return 0;
}

const PICTURE = /!\[[^\]\n]*\]\(([^)\s]+)\)/g;
async function say(desk: Desk, { words: typed, word, got, last }: Call<'say'>): Promise<number> {
  const words = strip(typed ?? await desk.input());
  if (!words) throw new Refused('There are no words. Nothing was said.');
  const missing = [...words.matchAll(PICTURE)].map((m) => m[1].replace(/#.*$/, '')).filter((path) => !/^\w+:\/\//.test(path) && !isFile(at(desk.production, path)));
  if (missing.length) throw new Refused(`Nothing was said, for these are not there: ${missing.join(', ')}. Name each by its path from the top of the production.`);
  const now = +desk.now();
  // First the words, then the sign that the turn is over: whoever reads the sign finds the words.
  appendLine(pathOf(desk, 'said'), jsonText({ id: `o-${randomBytes(6).toString('hex')}`, at: now, words, ...(last ? { last: true } : {}) } satisfies Spoken));
  const sign = await changeSign(desk, ({ quiet: _, ...sign }) => signed(sign, { now, got, idle: !!last }));
  const mail = waiting(mailOf(desk), sign);
  const stop = mail.find((one) => one.stop);
  desk.say(['Said.', stop ? `\n[${stop.n}]\n${stop.words}\n` : '', mail.length ? `Something waits for you: greenlight talk next --word ${word}` : ''].filter(Boolean).join(' '));
  return 0;
}
