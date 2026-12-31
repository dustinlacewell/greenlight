import { KINDS, PATRON, type Event, type Placed } from '../../core/formats/feed.ts';
import { general } from '../../core/formats/numbers.ts';
import { byName, flat, strip } from '../../core/formats/text.ts';
import { departmentNames, fileNamed, somewhere } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { due, isJudgedBy, postOf } from '../../core/rules/told.ts';
import { flag, inWays, maybe, number, oneOf, option, options, word, type Given } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { add, changing, events, follow, handOver, leave, marksOf, sleep } from '../feeds.ts';
import { asItself } from '../in-a-room.ts';
import { putInTalk } from '../talks.ts';

const about = `    greenlight feed post AREA/PIECE WHO KIND FILE "one sentence" [--touches DEPARTMENT,...] [--asks "..."]
                                                               KIND: previz test study question take. FILE: - for none.
                                                               The sentence says what is different now
    greenlight feed comment WHO ID "words" [--at SECOND]        under the post ID; --to COMMENT-ID answers a comment
    greenlight feed open WHO ID                                 the post, its file and its comments; they count as read then
    greenlight feed took WHO COMMENT-ID                         this comment changed my work
    greenlight feed waiting WHO [--all]                         what waits for you; --all: everything you never opened
    greenlight feed follow WHO AREA/PIECE                       and \`leave\`. Who begins on a piece or posts there follows it
    greenlight feed sleep WHO AREA/PIECE ["what I wait for"]    nothing useful to do now: say so and end your turn

Post early: grey boxes and failed tests too. \`@NAME\` in your words reaches a maker or a department wherever they are.
With GREENLIGHT_ME=NAME in your shell, every greenlight command shows beneath its answer what waits for you.`;

const who = word();
const place = word('', undefined, { shown: 'AREA/PIECE' });
const id = word();
const TAKES = inWays({
  post: {
    place, who, kind: word('', oneOf(Object.keys(KINDS))), file: word(), words: word(),
    touches: options('whom it touches; more than once, or with commas', undefined, { shown: 'DEPARTMENT' }),
    asks: option('what you ask of them', undefined, { shown: 'WHAT' }),
  },
  comment: {
    who, id, words: word(),
    at: option('the second of the film you speak of', number, { shown: 'SECOND' }),
    to: option('the comment you answer', undefined, { shown: 'COMMENT-ID' }),
  },
  open: { who, id },
  took: { who, id },
  waiting: { who, all: flag() },
  follow: { who, place },
  leave: { who, place },
  sleep: { who, place, waits: maybe() },
});
type Call<Way> = Extract<Given<typeof TAKES>, { way: Way }>;

export default command({
  about,
  takes: TAKES,
  run(desk, args) {
    if (args.who === PATRON) throw new Refused('Only the patron writes as `patron`, on the site. What they said elsewhere: greenlight verdict, or say it as yourself.');
    asItself(desk, args.who);
    switch (args.way) {
      case 'post': return post(desk, args);
      case 'comment': return comment(desk, args);
      case 'open': return open(desk, args);
      case 'took': return took(desk, args);
      case 'waiting': return waiting(desk, args);
      case 'follow': return following(desk, args);
      case 'leave': return leaving(desk, args);
      case 'sleep': return sleeping(desk, args);
    }
  },
});

async function post(desk: Desk, { who, kind, words: typed, ...args }: Call<'post'>): Promise<void> {
  const p = desk.production;
  const where = somewhere(p, args.place);
  const words = flat(typed);
  if (!isJudgedBy(words)) throw new Refused(`One whole sentence, please: what is different now, or what do you want to know? Others decide by it whether to look, and "${words}" is too short.`);
  const touches = departments(desk, args.touches);
  const file = args.file === '-' ? '' : fileNamed(p, args.file, desk.folder);
  const e = await add(desk, where, { who, what: 'post', words, kind, file, touches, asks: flat(args.asks ?? '') }, true);
  putInTalk(desk, where, who, `posted ${KINDS[kind]}${file && `: ${file}`}. ${words} (${e.id})`);
  desk.say(`posted: ${e.id}`);
  show(desk, await handOver(desk, who, { posted: true }));
}

function departments({ production }: Desk, given: string[]): string[] {
  const named = [...new Set(given.flatMap((one) => one.split(',')).map(strip).filter(Boolean))];
  const there = departmentNames(production);
  const unknown = named.filter((name) => !there.includes(name));
  if (unknown.length) throw new Refused(`No department ${unknown.join(', ')}. There are: ${there.join(', ')}`);
  return named;
}

async function sleeping(desk: Desk, { who, place, waits }: Call<'sleep'>): Promise<void> {
  await sleep(desk, who, somewhere(desk.production, place), flat(waits ?? ''));
  desk.say('Noted: you are asleep. End your turn now. A call by your name or a new film wakes you.');
}

function thePost(all: Placed[], name: string): Placed {
  const post = postOf(all, name);
  if (!post) throw new Refused(`Nobody posted ${name}.`);
  return post;
}

async function comment(desk: Desk, { who, id, words: typed, at, to }: Call<'comment'>): Promise<void> {
  const all = events(desk);
  const words = flat(typed);
  if (!words) throw new Refused('A comment needs words.');
  const under = thePost(all, id);
  const answers = to || (id !== under.id ? id : undefined); // a comment named in place of the post: that is what they answer
  if (answers && !all.some((e) => e.id === answers && e.what === 'comment' && e.of === under.id)) {
    throw new Refused(`There is no comment ${answers} under ${under.id}. greenlight feed open ${who} ${under.id}`);
  }
  const e = await add(desk, under.place, { who, what: 'comment', words, of: under.id, to: answers, at });
  desk.say(`${e.id}, under ${under.id}`);
}

async function open(desk: Desk, { who, id }: Call<'open'>): Promise<void> {
  const all = events(desk);
  const post = thePost(all, id);
  const under = all.filter((e) => e.what === 'comment' && e.of === post.id);
  tell(desk, post);
  const takenBy = new Map(all.filter((e) => e.what === 'took').map((e) => [e.of, e.who]));
  for (const e of under) desk.say(said(e, takenBy.get(e.id)));
  if (post.who === who && under.length) desk.say(`Did one of them change your work? greenlight feed took ${who} COMMENT-ID`);
  await countAsRead(desk, who, [post, ...under].map((e) => e.id));
}

/** The post itself. */
function tell({ say }: Desk, post: Placed): void {
  say(`${post.id}, ${post.when.slice(0, 16).replace('T', ' ')}, ${post.place}: ${post.who} posted ${KINDS[post.kind ?? ''] ?? post.kind ?? ''}\n${post.words}`);
  if (post.touches) say(`Touches: ${post.touches.join(', ')}`);
  if (post.asks) say(`Asks: ${post.asks}`);
  if (post.file) say(post.file);
}

function said(e: Event, takenBy?: string): string {
  const second = e.at === undefined ? '' : ` at second ${general(e.at)}`;
  const to = e.to ? ` to ${e.to}` : '';
  const pictures = (e.pictures ?? []).map((picture) => ` {picture ${picture}}`).join('');
  return `- ${e.who}${to}${second}: ${e.words}${pictures}  [${e.id}]${takenBy ? `  ${takenBy} took it` : ''}`;
}

const countAsRead = (desk: Desk, who: string, ids: string[]): Promise<void> => changing(desk, who, (kept) => {
  const now = Math.floor(desk.now().getTime() / 1000);
  kept.opened = [...new Set([...kept.opened, ...ids])].sort(byName);
  kept.told = { ...Object.fromEntries(ids.map((id) => [id, now])), ...kept.told };
});

async function took(desk: Desk, { who, id }: Call<'took'>): Promise<void> {
  const c = events(desk).find((e) => e.id === id && e.what === 'comment');
  if (!c) throw new Refused(`There is no comment ${id}.`);
  await add(desk, c.place, { who, what: 'took', words: '', of: c.id });
  desk.say(`noted: ${c.who} changed your work`);
}

async function waiting(desk: Desk, { who, all }: Call<'waiting'>): Promise<void> {
  const lines = all ? neverOpened(desk, who) : await handOver(desk, who, { posted: true });
  show(desk, lines.length ? lines : ['Nothing waits for you.']);
}

/** Every line about what this one never opened, told or not. */
function neverOpened(desk: Desk, who: string): string[] {
  const { follows, names, opened } = marksOf(desk, who);
  return due(events(desk), { me: who, names, follows, told: new Set(opened), togetherAt: 0, now: 0, posted: true, all: true }).lines;
}

function show({ say }: Desk, lines: string[]): void {
  if (lines.length) say(lines.join('\n'));
}

async function following(desk: Desk, { who, place }: Call<'follow'>): Promise<void> {
  await follow(desk, who, somewhere(desk.production, place));
  desk.say(`${who} follows ${place}`);
}

async function leaving(desk: Desk, { who, place }: Call<'leave'>): Promise<void> {
  await leave(desk, who, place.replaceAll('\\', '/').replace(/^\/+|\/+$/g, ''));
  desk.say(`${who} no longer follows ${place}`);
}
