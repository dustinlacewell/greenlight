/**
 * The side of the one outside on the disk: its word, its sign, the handover in parts (docs/formats/outside.md). The parts
 * are laid down with the first of them, so that a page that is changed meanwhile moves nothing from one part to another.
 */
import { randomInt } from 'node:crypto';
import { isGroup, jsonOf, jsonText } from '../core/formats/json.ts';
import { mailIn, NO_SIGN, OUTSIDE, outsideIn, readIn, signIn, wordIn, type Mail, type Outside, type Sign, type Word } from '../core/formats/outside.ts';
import { clockText } from '../core/formats/times.ts';
import { at } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { cut, HOLDS, signed } from '../core/rules/outside.ts';
import { read } from '../core/store/files.ts';
import { held } from '../core/store/lock.ts';
import { writeWhole } from '../core/store/whole.ts';
import type { Desk } from './command.ts';

/** What the shell of an agent shows of one answer, and how much of that the lines round it may take. */
export const MOST = 28_000;
const AROUND = 700;

export const pathOf = ({ production: p }: Desk, name: keyof typeof OUTSIDE): string => at(p, p.pages.own, 'director', OUTSIDE[name]);
const pageOf = (desk: Desk, name: keyof typeof OUTSIDE): string => read(pathOf(desk, name));
const put = (desk: Desk, name: keyof typeof OUTSIDE, what: unknown): void => writeWhole(pathOf(desk, name), `${jsonText(what)}\n`);

/** The one outside, where the person has chosen it. */
export function chosen(desk: Desk): Outside {
  const outside = outsideIn(pageOf(desk, 'account'));
  if (!outside) throw new Refused(`No director from outside directs this production now. ${capital(desk.production.settings.patron)} chooses one on the site: Settings, Accounts.`);
  return outside;
}
const capital = (words: string): string => words[0].toUpperCase() + words.slice(1);

export const signOf = (desk: Desk): Sign => signIn(pageOf(desk, 'sign'));
export const wordOf = (desk: Desk): Word | undefined => wordIn(pageOf(desk, 'word'));
export const mailOf = (desk: Desk): Mail[] => mailIn(pageOf(desk, 'mail'));
/** How many work for it, as far as the site can see. */
export const makersOf = (desk: Desk): number => readIn(pageOf(desk, 'read')).makers;

/** One call after another: `job` is given the sign as it stands, and gives the new one. */
export const changeSign = (desk: Desk, job: (sign: Sign) => Sign): Promise<Sign> => held(pathOf(desk, 'sign'), () => {
  const sign = job(signOf(desk) ?? NO_SIGN);
  put(desk, 'sign', sign);
  return sign;
});

// ---- the handover

interface Laid { at: number; parts: string[] }
function lay(desk: Desk): Laid {
  const text = pageOf(desk, 'handover').trim();
  if (!text) throw new Refused('The site has not laid the handover down yet. Is it running? Try again in a minute: greenlight talk start');
  // The best places to cut: the line the site puts between two parts, and the beginning of a page.
  const laid = { at: +desk.now(), parts: cut(text.split(/(?<=\n\n---\n\n)|(?=<page path=)/), MOST - AROUND) };
  put(desk, 'parts', laid);
  return laid;
}
/** What it was given the first part of; anew where that is too long ago. */
function laidDown(desk: Desk): Laid {
  const laid = jsonOf(pageOf(desk, 'parts')) as Laid | undefined;
  return isGroup(laid) && Array.isArray(laid.parts) && Math.abs(+desk.now() - Number(laid.at)) < HOLDS ? laid as Laid : lay(desk);
}

/** The last part gives the word. */
export async function sayPart(desk: Desk, number: number): Promise<void> {
  const { name } = chosen(desk);
  const { parts } = number === 1 ? lay(desk) : laidDown(desk);
  if (number < 1 || number > parts.length) throw new Refused(`The handover has ${parts.length} ${parts.length === 1 ? 'part' : 'parts'}: greenlight talk start 1`);
  await changeSign(desk, (sign) => signed(sign, { now: +desk.now() }));
  desk.say(`[The handover of "${desk.production.settings.name}" for ${name}: part ${number} of ${parts.length}.]\n`);
  desk.say(parts[number - 1].trimEnd());
  if (number < parts.length) return desk.say(`\n[It goes on. Read the next part now: greenlight talk start ${number + 1}]`);
  const { word, until } = giveWord(desk);
  desk.say(`\n[This is the end of the handover. Your word is ${word}. It holds until ${clockText(new Date(until))}. Now ask what waits for you: greenlight talk next --word ${word}]`);
}

/** Letters and digits that nobody takes for one another. */
const SIGNS = 'abcdefghjkmnpqrstuvwxyz23456789';
const byChance = (): string => Array.from({ length: 4 }, () => SIGNS[randomInt(SIGNS.length)]).join('');
/** A new word takes the place of the old one. */
function giveWord(desk: Desk): Word {
  const before = wordOf(desk);
  let word = byChance();
  while (word === before?.word) word = byChance();
  const given = { word, until: +desk.now() + HOLDS };
  put(desk, 'word', given);
  return given;
}
