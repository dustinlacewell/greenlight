/** The words strangers and the reader are handed. They lie in a file, so that nobody can shade them on the way. */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { lineOf, strangers } from '../core/formats/first-sight.ts';
import { slashed, under } from '../core/formats/paths.ts';
import { filled, strip, unix } from '../core/formats/text.ts';
import { craftPages, type Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { clock, inWords } from '../core/rules/hearing.ts';
import { pick } from '../core/rules/moments.ts';
import { read } from '../core/store/files.ts';
import { writeWhole } from '../core/store/whole.ts';
import type { Desk } from './command.ts';
import { sheetsOf, soundOf } from './video/sheet.ts';

const STRANGER = `You see stills of a short film, twelve on each sheet, in order: left to right, then the next row. The last file tells you what you would hear. You were told nothing about it, and that is on purpose. Look at every file, and at nothing else on this computer.

{files}

Answer in plain words, from what you see:
1. What happens in this film? Tell it from beginning to end, as you would to a friend. Three to six sentences.
2. What is it about, or what is it for? One sentence. If you don't know, say so.
3. Where were you lost, and where did you want to look away? Give the seconds.
4. What did you see that did not seem to belong?
5. Which moment stays with you?`;

const READER = `Somebody made a film and meant one thing with it. People who were told nothing said what they saw. Compare by meaning, not by words. Be strict: what must be guessed was not seen.

MEANT: {meant}

{answers}

Say for each person what they saw of it and what they missed. Then end with exactly these two lines:
WORD: same, partly or no   (same: nearly everybody says what was meant; partly: an important part was missed; no: they tell another story)
NOBODY SAW: what no one saw, or "nothing" `;

const ONE = 'You were told nothing about this picture, and that is on purpose. Look at {files} and at nothing else on this computer. Then answer in plain words: What is this? What is it made of, and how large is it? Where does your eye go first, and where next? What is wrong with it?';

const DEFAULT = {
  Stranger: STRANGER, Reader: READER, 'First sheet': ONE,
  'How to ask': 'a fresh agent, or a person, who has read nothing of this production and is handed none of its memory',
};

/** The words of this production, where `production/checks/strangers.md` has a part `## Stranger` and so on; else ours. */
function words(p: Production, kind: keyof typeof DEFAULT): string {
  const own = read(craftPages(p, 'production', 'checks').get('strangers.md') ?? '');
  const found = own.split(/^## /m).slice(1).find((part) => part.startsWith(`${kind}\n`));
  return found === undefined ? DEFAULT[kind] : strip(found.slice(kind.length));
}

/** A folder for one look: who looks finds no name in it that tells anything. */
export const lookFolder = (): string => mkdtempSync(join(tmpdir(), 'look-'));

/** Lays the words into a page, and says how to ask with it. */
export function hand(p: Production, howMany: string, text: string, folder = lookFolder()): string {
  const page = under(folder, 'read-me.txt');
  writeWhole(page, `${text}\n`);
  return `Ask ${howMany}: ${words(p, 'How to ask')}. With these words and not one more:\n`
    + `    Read ${slashed(page)} and do exactly what it says. It is the whole of your task.`;
}

/** Stills of the film and its sound in words, for so many strangers. */
export function askStrangers({ production: p, run }: Pick<Desk, 'production' | 'run'>, film: string, howMany: number, name: string): string {
  const folder = lookFolder();
  const sheets = sheetsOf(run, { pick, clock }, film, folder).map(([sheet, times]) => `${slashed(sheet)}  (twelve moments, ${times})`);
  const sound = under(folder, 'sound.txt');
  writeWhole(sound, `What one hears in the film:\n${soundOf(run, inWords, film).join('\n')}\n`);
  const files = [...sheets, `${slashed(sound)}  (the sound, in words)`].join('\n');
  return `${hand(p, `${howMany} strangers, each alone`, filled(words(p, 'Stranger'), { files }), folder)}\n`
    + `Then each answer, whole: greenlight first-sight ${name} said ANSWER.txt`;
}

export function askReader(p: Production, page: string, call: string): string {
  const answers = strangers(page).map((answer, k) => `PERSON ${k + 1}\n${answer}`).join('\n\n');
  return `${hand(p, 'one more stranger, the reader', filled(words(p, 'Reader'), { meant: lineOf(page, 'meant'), answers }))}\nThen: ${call} judged ANSWER.txt`;
}

export const askOne = (p: Production, picture: string, folder: string): string =>
  hand(p, 'one stranger', filled(words(p, 'First sheet'), { files: slashed(picture) }), folder);

/** What somebody answered, out of a file or piped in (`-`). */
export async function answerFrom({ input, folder }: Pick<Desk, 'input' | 'folder'>, source: string): Promise<string> {
  const text = source === '-' ? unix(await input()) : read(resolve(folder, source));
  if (!strip(text)) throw new Refused('There is no answer in it.');
  return text;
}
