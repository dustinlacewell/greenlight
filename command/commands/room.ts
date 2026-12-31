import { readFileSync } from 'node:fs';
import { MOST_WORDS, shown, speaksTo, turns, turnText, type Turn } from '../../core/formats/talk.ts';
import { flat, strip, words } from '../../core/formats/text.ts';
import { at, heardOf, page, somewhere, talkOf } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { isFile, read } from '../../core/store/files.ts';
import { patiently, writeWhole } from '../../core/store/whole.ts';
import { flag, maybe, number, oneOf, option, word } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { asItself } from '../in-a-room.ts';
import { stopwatch } from '../stopwatch.ts';
import { putInTalk } from '../talks.ts';

const about = `    greenlight room AREA/PIECE say WHO "..."       one idea a turn; \`light: ...\` in it calls the light department
    greenlight room AREA/PIECE hear WHO            what was said since you last heard
    greenlight room AREA/PIECE hear WHO --wait 540 --called    sleeps until somebody calls you, or the director speaks
    greenlight room AREA/PIECE read                all of it
    greenlight room AREA/PIECE shown               the newest picture or film of each voice`;

/** seconds */
const LOOK_EVERY = 2;

export default command({
  about,
  takes: {
    piece: word('or AREA, or a folder below a piece', undefined, { shown: 'AREA/PIECE' }),
    does: word('', oneOf(['say', 'hear', 'read', 'shown'])),
    who: maybe('a department, a job, or director'),
    words: maybe(),
    wait: option('', number, { shown: 'SECONDS' }),
    called: flag('wake only when called by name'),
  },
  async run(desk, { piece, does, who, words: said, wait = 0, called }) {
    const p = desk.production;
    const place = somewhere(p, piece);
    if (does === 'read') return desk.say(page(p, talkOf(p, place)) || 'Nobody has said anything yet.');
    if (does === 'shown') return desk.say([...shown(page(p, talkOf(p, place)))].map(([voice, file]) => `${voice}: ${file}`).join('\n'));
    if (!who) throw new Refused(`Who are you? greenlight room ${place} ${does} WHO`);
    if (does === 'say') return say(desk, place, who, flat(said ?? ''));
    return hear(desk, place, who, wait, called);
  },
});

function say(desk: Desk, place: string, who: string, said: string): void {
  asItself(desk, who);
  if (!said) throw new Refused('Say something: greenlight room AREA/PIECE say WHO "..."');
  const many = words(said).length;
  if (many > MOST_WORDS && who !== 'director') throw new Refused(`${many} words. One idea a turn, ${MOST_WORDS} words at most.`);
  desk.say(`said in ${putInTalk(desk, place, who, said)}`);
}

/** Says what is new and remembers how far this voice has heard. 1: nothing came. */
async function hear(desk: Desk, place: string, who: string, wait: number, called: boolean): Promise<number> {
  const p = desk.production;
  const [talk, seen] = [at(p, talkOf(p, place)), at(p, heardOf(p, place, who))];
  const clock = stopwatch(desk, wait, LOOK_EVERY);
  for (;;) {
    const { fresh, end } = since(talk, Number(read(seen).trim()) || 0, who);
    if (fresh.length && (!called || fresh.some((turn) => speaksTo(who, turn)))) {
      writeWhole(seen, `${end}\n`);
      desk.say(fresh.map((turn) => strip(turnText(turn))).join('\n\n'));
      return 0;
    }
    if (clock.isOver()) {
      desk.say(called ? 'Nobody has called you.' : 'Nothing new.');
      return 1;
    }
    await clock.rest();
  }
}

/** The turns of others behind this many bytes, and how many bytes the talk has now. */
function since(talk: string, heard: number, who: string): { fresh: Turn[]; end: number } {
  const data = isFile(talk) ? patiently(() => readFileSync(talk)) : Buffer.alloc(0);
  const added = data.subarray(Math.min(heard, data.length)).toString('utf8').replaceAll('\r\n', '\n');
  return { fresh: turns(added).filter((turn) => turn.who !== who), end: data.length };
}
