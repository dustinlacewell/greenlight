/** What an agent of a room is told: when it comes, while it works, and when it is woken. Pure. */
import type { Why } from '../../../core/formats/deliverable.ts';
import { isBroken, type One, type Stand } from '../../../core/rules/deliverable.ts';
import type { Happening } from './happenings.ts';

/** The newest that was said is handed over whole, up to so many signs. */
const MOST = 9000;
const line = (h: Happening): string => `**${h.time} ${h.who}${h.of ? `, beneath the post ${h.of}` : ''}:** ${h.words}`;

export function newsWords(news: Happening[], place: string): string {
  const kept: string[] = [];
  let room = MOST;
  for (const h of [...news].reverse()) {
    const one = line(h);
    if (kept.length && one.length > room) break;
    kept.unshift(one);
    room -= one.length;
  }
  const left = news.length - kept.length;
  return [...(left ? [`(${left} earlier ones: greenlight room ${place} read)`] : []), ...kept].join('\n\n');
}

/** The one department whose trade is the work as a whole. */
const KEEPS_AN_EYE = 'production';

const list = (all: string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);

function howItGoes(place: string, room: string, { department, job }: One, away: string[]): string {
  return `HOW IT GOES IN THIS ROOM
- **Talk** with \`greenlight room ${place} say ${department} "..."\`, as people do who sit in one room: short, one thing at a time, to somebody by name. Ask for what this job needs, and say what for. Only \`name: ...\` or \`name, ...\` where a sentence begins, or \`@name\`, calls somebody, and that one hears it at once. The director hears \`director: ...\`; ask there only what nobody else can decide.
- **What the others say reaches you by itself** between your steps. Never wait or look for it. What stood here before you came: \`greenlight room ${place} read\`. The words you end your turn with are read by nobody: whatever the others should know, say in the room, and show a picture, a film or a build by its path.
${away.length ? `- **Not here, and to be had:** ${list(away)}. Call one in as you call those who are here, \`${away[0]}: ...\`, and say what for: it comes with a briefing of its own. That costs a whole start, so do it when the job needs that trade, and not to be complete.
` : ''}- **Before you begin something,** say so, and look whether somebody has it already.
- **Your trade is yours, and theirs is theirs.** Do what ${department} is there for, as well as it can be done. Whoever notices that something is missing asks the department whose trade it is, and doesn't make it.${department === KEEPS_AN_EYE ? '\n- **You keep an eye on what will be needed** and whether somebody is on it. You do that by asking those whose trade it is, early. You don\'t lead, you hand out nothing, and you make nothing of theirs.' : ''}
- **Within your trade you are free:** begin elements, studies and trials on the way, whatever this work needs. Lay down the place (\`greenlight help new\`), then \`greenlight deliver STUDY --for ${place}\`. That links the two and starts nobody; what you post there (\`greenlight feed post STUDY ${job} test FILE "..."\`) is heard here.
- **What two of you must agree on,** the order of numbers in a file for example, stands in \`${room}/pinned.md\`, one line each. Look there before you read or write what another one made.
- **Nothing uncontrived to do now?** End your turn, without a word if you like. You sleep, and what goes on here wakes you. Say nothing only to agree or to thank.
- **The end is three things:** the work itself, and from each department that made something a look back and the change of its own pages. When your part stands: \`greenlight look-back ${job}\`, then \`greenlight hand-in ${job} FILE\`.`;
}

export interface Coming { place: string; /** the folder of the room, from the top */ room: string; stand: Stand; one: One; /** empty: none could be written */ briefing: string; news: Happening[]; /** every department there is */ others: string[] }
/** `one.ended`: somebody of this department was here before it. */
export function firstWords({ place, room, stand, one, briefing, news, others: known }: Coming): string {
  const others = stand.crew.filter((c) => c !== one).map((c) => c.department);
  return [
    `You are ${one.department}, in the room of ${place}${others.length ? ` with ${list(others)}: one agent of each department. You share this room and this one piece of work. Nobody leads it; sort out among yourselves who does what.` : '. Nobody else is here yet.'}`,
    ...(one.calledBy ? [`${one.calledBy} called you in, and the others were here before you. What was said since they came stands below: look there for what you are wanted for.`] : []),
    `WHAT IS WANTED, in the words of ${stand.by === 'director' ? 'the director' : stand.by}:\n${stand.words}`,
    briefing ? `The \`greenlight begin\` of your job was run for you; don't run it again. Your job is called \`${one.job}\`. This was picked out for you:\n\n${briefing}`
      : `No briefing could be written for you. Run \`greenlight begin ${one.job} ${place} ${one.department}\` first. Your job is called \`${one.job}\`.`,
    howItGoes(place, room, one, known.filter((d) => !stand.crew.some((c) => c.department === d))),
    ...(one.ended ? [`Another agent of your department was here before you and broke off. What it said stands in the room, and what it made lies in the place: read both first, and go on from there.`] : []),
    ...(news.length ? [`SAID IN THE ROOM SINCE\n\n${newsWords(news, place)}`] : []),
  ].join('\n\n');
}

const SLEEP_ON = 'Do what your trade is there for now, or end your turn without a word and sleep on.';
export function wakeWords({ place, why, news, one }: { place: string; why: Why; news: Happening[]; one: One }): string {
  const said = news.length ? `\n\n${newsWords(news, place)}` : '';
  const meantime = said && `\n\nMeanwhile in the room:${said}`;
  if (!one.runs && isBroken(one)) return `Your last turn broke off in the middle. See what of it is there, and go on. A command that ran then may still be running: look before you start it again.${meantime}`;
  if (why === 'goes on') return `The pause of ${place} is over. Go on with what you were at when it began.${meantime}`;
  return `${why === 'called' ? 'You are asked for' : 'You slept. This went on'} in the room of ${place}:${said}\n\n${SLEEP_ON}`;
}
export const meanwhile = (place: string, news: Happening[]): string => `Meanwhile in the room of ${place}:\n\n${newsWords(news, place)}`;

export const goesOnWords = (place: string): string => `[The site: the pause of ${place} is over. Go on as before.]`;
/** For who is still at work when it is paused or finished by hand. */
export const stopWords = (place: string, stand: Stand): string | undefined => {
  if (stand.state === 'paused') return `[The site: ${place} is paused by ${stand.paused!.by}: ${stand.paused!.why}. Bring what you are at to a good end, begin nothing new, and end your turn.]`;
  if (stand.state === 'finished') return `[The site: ${place} is finished. Put away what you are at, begin nothing new, and end your turn.]`;
  return undefined;
};
