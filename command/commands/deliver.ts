import { readFileSync } from 'node:fs';
import type { Event, Marks } from '../../core/formats/deliverable.ts';
import { eventLine, events } from '../../core/formats/deliverable.ts';
import { begun } from '../../core/formats/begun.ts';
import { flat } from '../../core/formats/text.ts';
import { secondsText } from '../../core/formats/times.ts';
import { shown } from '../../core/formats/talk.ts';
import { at, crewNames, deliverableOf, feedOf, lookBackOf, page, somewhere, talkOf } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { costOf, inAWord, isBroken, isGone, jobAt, jobsOf, standOf, type Cost, type One, type Stand } from '../../core/rules/deliverable.ts';
import { follows, isOver, weekAt } from '../../core/rules/pace.ts';
import { appendLine } from '../../core/store/append.ts';
import { isFile, sizeOf } from '../../core/store/files.ts';
import { flag, maybe, option, word } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { newestHandIn } from '../hand-ins.ts';
import { ROOM } from '../in-a-room.ts';
import { putInTalk } from '../talks.ts';
import { weekNow } from '../week.ts';

const about = `    greenlight deliver AREA/PIECE "what is wanted, and all there is to say about it" --with science,light
    greenlight deliver AREA/PIECE "..." --all           every department of the production; dear
    greenlight deliver AREA/PIECE                       how it stands: who is at work, who sleeps, what each has cost
    greenlight deliver AREA/PIECE --pause "why"         nobody is woken; what is said is kept
    greenlight deliver AREA/PIECE --go-on
    greenlight deliver AREA/PIECE --finish              it is done, and nobody is woken any more
    greenlight deliver STUDY --for AREA/PIECE           a study or an element that was begun for this place

Name those the job plainly needs. Whoever is in the room calls in any other department of the production by its name (\`light: ...\`) when it is needed, and it comes with its own briefing. Without --with or --all you see which departments there are, and nobody is called.

The place must be there already: greenlight new. The site must run: it prepares a short briefing for each department and starts one agent of each of these, all in the room of the place. Nobody leads. Who ends its turn sleeps and is woken by what goes on in the room: at once where it is named (\`name:\`, \`name,\` or \`@name\`), or where the patron or the director speak; by all else together, once the room is quiet for a moment. Say in the room what you have to say; the director is told who calls it there, and when all is quiet.

--for links two places and starts nobody: what is posted at the study also stands in the room it was made for.`;

export default command({
  about,
  takes: {
    place: word('AREA/PIECE, or AREA', undefined, { shown: 'AREA/PIECE' }),
    words: maybe('what is wanted'),
    with: option('the departments the job plainly needs', undefined, { shown: 'DEPARTMENT,DEPARTMENT' }),
    all: flag('every department of the production'),
    as: option('who calls; the director, if nobody is named', undefined, { shown: 'WHO' }),
    for: option('the place this one was made for', undefined, { shown: 'AREA/PIECE' }),
    pause: option('nobody is woken until --go-on', undefined, { shown: 'WHY' }),
    'go-on': flag('after a pause'),
    finish: flag('it is done'),
    now: flag('call although the plan is used faster than planned'),
    anyway: flag('finish: although somebody works, or has not handed in'),
  },
  run(desk, args) {
    const { production: p } = desk;
    const place = somewhere(p, args.place);
    const by = args.as ?? 'director';
    if (args.for !== undefined) return link(desk, place, somewhere(p, args.for), by);
    const stand = standAt(desk, place);
    const words = flat(args.words ?? '');
    const changes = !!words || args.pause !== undefined || args['go-on'] || args.finish;
    if (!changes) return desk.say(told(place, stand));
    if (desk.env[ROOM]) throw new Refused(`You work in the room of ${desk.env[ROOM]}. Who comes, and when it is done, is the director's: say it there, \`director: ...\`. A study of your own: greenlight deliver STUDY --for ${desk.env[ROOM]}`);
    if (args.pause !== undefined) return pause(desk, place, stand, by, flat(args.pause));
    if (args['go-on']) return goOn(desk, place, stand, by);
    if (args.finish) return finish(desk, place, stand, by, words, args.anyway);
    return call(desk, place, stand, by, words, args.with, args);
  },
});

const standAt = ({ production: p }: Pick<Desk, 'production'>, place: string): Stand => standOf(events(page(p, deliverableOf(p, place))));
type Bare<E> = E extends Event ? Omit<E, 'at'> : never;
const note = ({ production: p, now }: Desk, place: string, e: Bare<Event>): void =>
  appendLine(at(p, deliverableOf(p, place)), eventLine({ at: secondsText(now()), ...e } as Event));

function call(desk: Desk, place: string, stand: Stand, by: string, words: string, named: string | undefined, { all, now }: { all: boolean; now: boolean }): void {
  const { production: p } = desk;
  if (stand.state === 'open' || stand.state === 'paused') {
    throw new Refused(`A crew is in this room already. Say it to them: greenlight room ${place} say ${by} "..."   or end it first: greenlight deliver ${place} --finish`);
  }
  const known = crewNames(p);
  if (named === undefined && !all) throw new Refused(`Nobody was called. Whom does this job plainly need? --with a,b. The others can be called in by name later, from the room. There are: ${known.join(', ')}. Every one of them: --all`);
  const departments = all ? known : [...new Set(named!.split(/[\s,]+/).filter(Boolean))];
  const unknown = departments.filter((d) => !known.includes(d));
  if (unknown.length || !departments.length) throw new Refused(`No department ${unknown.join(', ')}. There are: ${known.join(', ')}`);
  if (!now) overThePace(desk);
  const names = new Set([...begun(page(p, p.pages.begun)).map((b) => b.job), ...jobsOf(events(page(p, deliverableOf(p, place))))]);
  const jobs = Object.fromEntries(departments.map((d) => [d, jobAt(place, d, names)]));
  putInTalk(desk, place, by, words);
  const from: Marks = { talk: sizeOf(at(p, talkOf(p, place))), feed: sizeOf(at(p, feedOf(p, place))) };
  note(desk, place, { is: 'ordered', by, words, departments, jobs, from });
  desk.say(`${departments.length === 1 ? 'One department is' : `${departments.length} departments are`} called into the room of ${place}: ${departments.join(', ')}. The site prepares them and starts them. How it stands: greenlight deliver ${place}`);
}

/** A crew is the dearest thing there is to begin. */
function overThePace(desk: Desk): void {
  const { heard } = weekNow(desk);
  if (heard && isOver(heard, weekAt(desk.production.settings.week, desk.now()))) throw new Refused(`The plan is used faster than planned: ${follows(heard.week.used, weekNow(desk).line ?? 0, heard)}. Nobody was called. Fewer departments, or later; or all the same: --now`);
}

function link(desk: Desk, study: string, place: string, by: string): void {
  if (study === place) throw new Refused('A place is not made for itself.');
  if (standAt(desk, place).madeFor === study) throw new Refused(`${place} was itself made for ${study}.`);
  if (standAt(desk, study).madeFor !== place) note(desk, study, { is: 'made for', place, by });
  if (!standAt(desk, place).linked.has(study)) note(desk, place, { is: 'linked', place: study, by, from: sizeOf(at(desk.production, feedOf(desk.production, study))) });
  desk.say(`${study} is made for ${place}. What is posted there from now on also stands in the room of ${place}. Nobody was started.`);
}

function pause(desk: Desk, place: string, stand: Stand, by: string, why: string): void {
  if (stand.state !== 'open') throw new Refused(`Nothing to pause: ${place} is ${inAWord(stand)}.`);
  if (!why) throw new Refused('Say why, for whoever finds it paused: --pause "..."');
  note(desk, place, { is: 'paused', by, why });
  desk.say(`${place} is paused. Who works comes to a good end; nobody is woken, and what is said is kept. On: greenlight deliver ${place} --go-on`);
}
function goOn(desk: Desk, place: string, stand: Stand, by: string): void {
  if (stand.state !== 'paused' && !(stand.state === 'open' && stand.limited)) throw new Refused(`${place} is not paused: ${inAWord(stand)}.`);
  note(desk, place, { is: 'goes on', by });
  desk.say(`${place} goes on.`);
}

function finish(desk: Desk, place: string, stand: Stand, by: string, words: string, anyway: boolean): void {
  if (stand.state === 'none' || stand.state === 'finished') throw new Refused(`Nothing to finish: ${place} is ${inAWord(stand)}.`);
  const works = stand.crew.filter((c) => c.runs).map((c) => c.department);
  const said = readSince(at(desk.production, talkOf(desk.production, place)), stand.from.talk);
  const owe = stand.crew.filter((c) => made(desk, c, said) && !newestHandIn(desk, c.job));
  if (!anyway && works.length) throw new Refused(`Still at work: ${works.join(', ')}. Wait for them, or: --finish --anyway`);
  if (!anyway && owe.length) {
    throw new Refused(`${owe.map((c) => c.department).join(', ')} made something here and handed nothing in: no look-back, no change of their pages. Call them in the room, that wakes them; or: --finish --anyway`);
  }
  note(desk, place, { is: 'finished', by, ...(words ? { words } : {}) });
  const handed = stand.crew.filter((c) => newestHandIn(desk, c.job)).map((c) => c.department);
  desk.say(`${place} is finished. Handed in by: ${handed.join(', ') || 'nobody'}.`);
}
/** Since they were called: what stood in the room before is not theirs. */
const readSince = (talk: string, from: number): string => (isFile(talk) ? readFileSync(talk).subarray(from).toString('utf8').replaceAll('\r\n', '\n') : '');
/** It showed something, or began its look-back. */
function made({ production: p }: Desk, { department, job }: One, said: string): boolean {
  const show = shown(said);
  return show.has(job) || show.has(department) || isFile(at(p, lookBackOf(p, job)));
}

function told(place: string, stand: Stand): string {
  const { state, paused, crew, linked, madeFor, limited, wakes } = stand;
  const all = [stand.earlier, ...crew.map((c) => c.cost)];
  const head = `${place}: ${inAWord(stand)}${paused ? `, by ${paused.by}: ${paused.why}` : ''}`;
  return [
    head,
    ...(state === 'none' ? [] : [`Wanted (${stand.by}): ${stand.words}`]),
    ...(stand.earlier.turns ? [`- the rounds before: ${used(stand.earlier)}`] : []),
    ...crew.map((c) => `- ${c.department} (${c.job}): ${doing(c)}${c.calledBy ? `, called in by ${c.calledBy}` : ''}${c.cost.turns ? `; ${used(c.cost)}` : ''}`),
    ...(costOf(all).turns ? [`In all: ${used(costOf(all))}. Read counts at every step all that an agent remembers, most of it from the cache.`] : []),
    ...(limited ? [`Nobody is woken any more after ${wakes} wakes. Read the talk. Is it worth more: greenlight deliver ${place} --go-on`] : []),
    ...(madeFor ? [`Made for ${madeFor}`] : []),
    ...(linked.size ? [`Made for this place: ${[...linked.keys()].join(', ')}`] : []),
  ].join('\n');
}
const inWords = (n: number): string => (n < 1000 ? `${n}` : n < 1_000_000 ? `${Math.round(n / 1000)} thousand` : `${(n / 1_000_000).toFixed(2)} million`);
const times = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
const used = (c: Cost): string => `${times(c.turns, 'start')}, ${times(c.wakes, 'wake')}, ${inWords(c.read)} tokens read, ${inWords(c.written)} written${c.unknown ? ` (${times(c.unknown, 'turn')} cut off and not counted)` : ''}`;
const doing = (c: One): string => {
  if (c.runs) return 'at work';
  if (isBroken(c)) return isGone(c) ? 'gone' : 'broke off, comes back';
  if (!c.ended) return c.briefing !== undefined ? 'about to begin' : 'being prepared';
  return 'asleep';
};
