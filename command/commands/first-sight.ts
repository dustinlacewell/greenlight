import { copyFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { begunAnew, filmMark, lineOf, LONGEST, readerSays, strangers, withAnswer, withLine } from '../../core/formats/first-sight.ts';
import { count, top } from '../../core/formats/pages.ts';
import { under } from '../../core/formats/paths.ts';
import { flat } from '../../core/formats/text.ts';
import { clockText } from '../../core/formats/times.ts';
import { at, page, rel } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { isFile, markOf } from '../../core/store/files.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { any, maybe, Misused, oneOf, word } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { shut, sightPageOf } from '../sight.ts';
import { answerFrom, askOne, askReader, askStrangers, lookFolder } from '../strangers.ts';

const about = `    greenlight first-sight FILM                          what is missing, and the next step
    greenlight first-sight FILM meant "sentence" "what comes before it" "what comes after it"
                                                         seal it, best before the film is made
    greenlight first-sight FILM show                     sheets of stills and the words for the strangers
    greenlight first-sight FILM said ANSWER.txt          one stranger's answer, whole ( - reads it from the pipe)
    greenlight first-sight FILM judged ANSWER.txt        what the reader said who compared
    greenlight first-sight FILM goes "why"               only after \`partly\`: why it goes all the same
    greenlight first-sight PICTURE look                  one stranger, one look, no page

A stranger is a fresh agent, or a person, who has read nothing of this production. An agent that is handed the memory of the
house is none. Your own words for them: a page \`production/checks/strangers.md\` with the parts Stranger, Reader, First sheet, How to ask.`;

const HEAD = ['what strangers who were told nothing saw in this film, beside what we meant', 'raw',
  'recorded; they saw stills in order and read the sound in words; they saw no motion', 'written by greenlight first-sight'] as const;
const WHOLE_ANSWER = 25; // words
const WHOLE_REASON = 6;

const STEPS = ['next', 'meant', 'show', 'said', 'judged', 'goes', 'look'] as const;
/** how many words may follow each */
const MOST: Record<(typeof STEPS)[number], number> = { next: 0, meant: 3, show: 0, said: 1, judged: 1, goes: Infinity, look: 0 };

export default command({
  about,
  takes: { film: word(), step: maybe('', oneOf(STEPS)), words: any() },
  async run(desk, { film, step = 'next', words }) {
    if (words.length > MOST[step]) throw new Misused(`it can do nothing with ${words.slice(MOST[step]).map((w) => `\`${w}\``).join(' ')}`);
    const name = rel(desk.production, film, desk.folder);
    if (step !== 'next' && step !== 'meant' && !isFile(at(desk.production, name))) throw new Refused(`${film}: no such file.`);
    switch (step) {
      case 'next': return next(desk, name);
      case 'meant': return meant(desk, name, words);
      case 'show': return show(desk, name);
      case 'said': return said(desk, name, words[0]);
      case 'judged': return judged(desk, name, words[0]);
      case 'goes': return goes(desk, name, flat(words.join(' ')));
      case 'look': return look(desk, name);
    }
  },
});

const sightPage = ({ production }: Desk, name: string): string => page(production, sightPageOf(name));
const write = ({ production }: Desk, name: string, text: string): void => writeWhole(at(production, sightPageOf(name)), text);
/** Did they see the film as it is now? */
function isSameFilm({ production }: Desk, name: string, text: string): boolean {
  const film = at(production, name);
  return isFile(film) && filmMark(text) === markOf(film);
}

/** Tells what is missing; a 1 where the film may not be shown. */
function next(desk: Desk, name: string): number {
  const { production: p, say } = desk;
  const text = sightPage(desk, name);
  const call = `greenlight first-sight ${name}`;
  const asked = strangers(text).length, wanted = p.settings.strangers;
  let step: string;
  if (!lineOf(text, 'meant')) step = `Seal what you meant: ${call} meant "what a stranger will say they saw" "what comes before it" "what comes after it"`;
  else if (!isFile(at(p, name))) step = 'Sealed. The film is not there yet.';
  else if (!isSameFilm(desk, name, text)) step = `No stranger has seen this film: ${call} show`;
  else if (asked < wanted) step = `${asked} of ${wanted} strangers have answered: ${call} said ANSWER.txt`;
  else if (!lineOf(text, 'verdict')) step = askReader(p, text, call);
  else {
    const reason = shut(p, name);
    say(reason || 'It may go to the patron.');
    return reason ? 1 : 0;
  }
  say(step);
  return 0;
}

/** What we meant is written down before anybody is asked. */
function meant(desk: Desk, name: string, [sentence, before, after]: string[]): void {
  const { production: p, now, say } = desk;
  if (!(sentence && before && after)) throw new Refused('Three things: what a stranger will say they saw, what comes before it, what comes after it.');
  if (count(sentence) > LONGEST) throw new Refused(`${count(sentence)} words. One plain sentence a stranger could say, ${LONGEST} at most.`);
  const text = sightPage(desk, name);
  if (strangers(text).length && isSameFilm(desk, name, text)) {
    throw new Refused('Strangers have answered already. A sentence changed to fit their answers is worth nothing: change the film.');
  }
  const moment = isFile(at(p, name)) ? 'after' : 'before';
  write(desk, name, top(...HEAD, `First sight: ${basename(name, extname(name))}`)
    + `- meant: ${flat(sentence)}\n- before it: ${flat(before)}\n- after it: ${flat(after)}\n- sealed: ${clockText(now())}, ${moment} the film was made\n`);
  say(`Sealed in ${sightPageOf(name)}`);
}

function show(desk: Desk, name: string): void {
  const { production: p, say } = desk;
  const text = sightPage(desk, name);
  if (!lineOf(text, 'meant')) throw new Refused(`First seal what you meant: greenlight first-sight ${name} meant "sentence" "before" "after"`);
  if (lineOf(text, 'verdict') && isSameFilm(desk, name, text)) {
    throw new Refused('Strangers have spoken about this very film. Nobody is asked until the answer pleases: change the film.');
  }
  const words = askStrangers(desk, at(p, name), p.settings.strangers, name);
  write(desk, name, withLine(begunAnew(text), 'film', `\`${name}\` ${markOf(at(p, name))}`));
  say(words);
}

async function said(desk: Desk, name: string, source = '-'): Promise<void> {
  const { production: p, say } = desk;
  const text = sightPage(desk, name), words = await answerFrom(desk, source), wanted = p.settings.strangers;
  if (!isSameFilm(desk, name, text)) throw new Refused(`They saw another film. First: greenlight first-sight ${name} show`);
  const number = strangers(text).length + 1;
  if (number > wanted) throw new Refused(`${wanted} strangers have answered; that is all of them.`);
  if (count(words) < WHOLE_ANSWER) throw new Refused('That is no whole answer.');
  const answered = withAnswer(text, `Stranger ${number}`, words);
  write(desk, name, answered);
  say(`${number} of ${wanted} written down.`);
  if (number === wanted) say(askReader(p, answered, `greenlight first-sight ${name}`));
}

async function judged(desk: Desk, name: string, source = '-'): Promise<number> {
  const wanted = desk.production.settings.strangers;
  const text = sightPage(desk, name), words = await answerFrom(desk, source);
  const asked = strangers(text).length;
  if (asked < wanted) throw new Refused(`${asked} of ${wanted} strangers have answered.`);
  if (lineOf(text, 'verdict')) throw new Refused('This film was compared already.');
  const found = readerSays(words);
  if (!found) throw new Refused('The reader must end with a line "WORD: same", "partly" or "no", and a line "NOBODY SAW: ..."');
  const compared = withLine(withLine(text, 'verdict', found.word), 'nobody saw', found.lost);
  write(desk, name, withAnswer(compared, 'The reader who compared', words));
  return next(desk, name);
}

function goes(desk: Desk, name: string, why: string): number {
  const text = sightPage(desk, name);
  if (lineOf(text, 'verdict') !== 'partly') throw new Refused('Only a film that strangers saw partly goes by a word of yours.');
  if (count(why) < WHOLE_REASON) throw new Refused('Say in a whole sentence why it goes all the same.');
  write(desk, name, withLine(text, 'goes all the same', why));
  return next(desk, name);
}

/** The picture lies alone under a name that tells nothing. */
function look({ production: p, say }: Desk, name: string): void {
  const folder = lookFolder();
  const alone = under(folder, `1${extname(name)}`);
  copyFileSync(at(p, name), alone);
  say(askOne(p, alone, folder));
}
