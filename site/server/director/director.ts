/**
 * The one lasting talk with the director of this production. Each word is written down before it is handed on; the
 * session is started with the first words, gone on with after a restart, and begun anew when it is lost. It runs in a
 * program of its own (host.ts), so that the site can be started again beneath it.
 */
import { randomBytes } from 'node:crypto';
import type { Asked, News, Said, Standing, TroubleKind } from '../../shared/director.ts';
import { readInUse, writeInUse, type InUse } from '../accounts/file.ts';
import { askAccount, type Told } from '../accounts/ask.ts';
import { carrySession } from '../accounts/carry.ts';
import { samePlace, standardFolder } from '../accounts/places.ts';
import { homedir } from 'node:os';
import type { Pair } from '../../shared/models.ts';
import type { Outside } from '../../../core/formats/outside.ts';
import { clockText } from '../../../core/formats/times.ts';
import { afterCut, backWords, firstWords, handed, whose } from './hand.ts';
import { emptyMailbox } from './outside.ts';
import { asking, doing, openSigns, SHORTENS, writing } from './in-words.ts';
import { openBox, type Box } from './inbox/box.ts';
import type { Broke } from './inbox/inbox.ts';
import { QUIET } from '../base/quiet.ts';
import { cutOff, type Keeper, type Kept, type Talk } from './keep.ts';
import { masked } from './mask.ts';
import type { Crew, CrewParts } from '../news/crew.ts';
import type { MomentOf } from './moment.ts';
import { pairFile, pairs } from './pair.ts';
import type { SayMore } from './link.ts';
import { reach } from './reach.ts';
import type { Heard, Runner, Session } from './runner.ts';
import { chosenIn, sizes } from './size.ts';
import { addStep } from './steps-file.ts';
import { stepper } from './steps.ts';
import { unanswered } from './talk.ts';
import { arrivedWords, leftWords, stayedWords, winding, type Laid } from './winding.ts';
import { isLostSession, kindOfError, troubleOf, whyBroke } from './trouble.ts';

export interface Parts {
  root: string;
  runner: Runner;
  /** the one for an account that is a director from outside */
  outside?: Runner;
  talk: Talk;
  kept: Keeper;
  model: string;
  neverAsks?: boolean;
  /** the talk's path from the top of the production */
  file: string;
  instructions(outside?: Outside): string;
  moment?: MomentOf;
  now?: () => Date;
  /** what wakes it, beside their words (inbox/) */
  box?: Box;
  /** the makers' news and their sleep; without it, nothing is handed to them and none is held */
  crew?(on: Required<Pick<CrewParts, 'may' | 'changed'>>): Crew;
  /** how an account is asked, how the talk is taken along to it, and how long makers get; tests have their own */
  moves?: Partial<Moves>;
}
interface Moves { ask(folder: string | undefined): Promise<Told>; carry(session: string, from: string, to: string): Promise<void>; patience: number; calm: number; look: number }
/** so long the program may take to say how long the talk is, after a move */
const MOVED = 60_000;
type Asks = Extract<Heard, { is: 'asks' }>;
/** the program answers a stop at once, and what he had said by then comes a moment later */
const STOP_WAITS = 5000;
/** What was said behind this message; all of it where it is not there. */
const after = (talk: Said[], id?: string): Said[] => talk.slice(talk.findIndex((s) => s.id === id) + 1);
const newId = () => `m-${randomBytes(6).toString('hex')}`;

export function director({ root, runner, outside: outsider, talk, kept, model, neverAsks = false, file, instructions, moment = async () => undefined, now = () => new Date(), box = openBox(root, () => now().getTime()), moves = {}, crew: crewOn }: Parts) {
  const pages = new Set<(news: News) => void>();
  const open = new Map<string, Asks & { asked: Asked }>();
  let standing: Standing = { state: 'asleep', atWork: [], asked: [] };
  let session: Session | undefined;
  let starting: Promise<Session | undefined> | undefined;
  /** as the program names it, before those are marked that sleep */
  let listed: Standing['atWork'] = [];
  const far = (): Outside | undefined => readInUse(root).outside;
  const crew = crewOn?.({ may: () => !wind.going(), changed: () => atWork(listed) });
  /** what is in hand beside the talk: one that sleeps is at rest */
  const inWork = () => standing.atWork.filter((t) => !t.asleep);
  /** they pressed Stop, and the end of his turn has not come yet */
  let turnEnds: (() => void) | undefined;
  /** what the next session must be told before their words */
  let before = '';
  /** what the site has to tell of a move to another account; it goes with the next words */
  let moved = '';
  /** they chose another size for its memory than this session was started with */
  let otherWindow = false;
  /** what of the inbox was sent in the middle of a turn, and is not taken up yet */
  const unheard = new Set<string>();
  // Where a step cannot be let go of, their words wait for its end, as they always did.
  const reaching = reach(() => { session?.letGo().catch(() => reaching.heard()); });

  /** the last line of the talk: what is done now stands under it */
  let lastSaid = talk.read().at(-1)?.id;

  const tell = (news: News) => { for (const page of pages) page(news); };
  const keep = (change: Kept) => kept.write({ ...kept.read(), ...change });
  /** What a maker does changes every few seconds; who they are, seldom. */
  function keepMakers(list: Standing['atWork']): void {
    const makers = list.filter((t) => t.maker && !t.asleep).map((t) => t.what);
    if (makers.join('\n') !== (kept.read().makers ?? []).join('\n')) keep({ makers });
  }
  function stand(change: Partial<Standing>): void {
    const next = { ...standing, ...change };
    if (next.state === 'working') next.since = standing.state === 'working' ? standing.since : now().getTime();
    else { delete next.doing; delete next.since; }
    if (JSON.stringify(next) === JSON.stringify(standing)) return;
    standing = next;
    tell({ standing });
  }
  function atWork(list: Standing['atWork']): void {
    listed = list;
    stand({ atWork: crew?.mark(list) ?? list });
    keepMakers(standing.atWork);
  }
  /** Nobody is at work any more: who is held is let go of. */
  function nobody(): void {
    crew?.release();
    listed = [];
  }
  function write(one: Omit<Said, 'id' | 'at'> & { id?: string }): Said {
    const { id = newId(), who, words, ...more } = one;
    const said: Said = { id, at: clockText(now()), who, words: who === 'patron' ? words : masked(words), ...more };
    talk.add(said);
    lastSaid = said.id;
    tell({ said: [said] });
    return said;
  }
  const steps = stepper({ root, now, keep: (step) => addStep(root, step), tell: (step) => tell({ steps: [step] }) });
  const chosen = chosenIn(root);
  const size = sizes({ chosen, session: () => session, show: (now) => stand({ size: now }), say: (words) => { write({ who: 'site', words }); }, now: () => now().getTime() });
  const pair = pairs({ file: pairFile(root), show: (now) => stand({ model: now }), say: (words) => { write({ who: 'site', words }); } });
  pair.tell();
  const inTrouble = (kind: TroubleKind, more: Parameters<typeof troubleOf>[1] = {}) => stand({ trouble: troubleOf(kind, { now: now(), ...more }) });

  /** A request that is sent again by itself is no end. Only what the patron can mend, or has to wait for, is told. */
  function triesAgain({ error, text, until }: Extract<Heard, { is: 'retries' }>): void {
    const kind = kindOfError(error, text);
    if (kind !== 'other' && (kind !== 'busy' || standing.state === 'working')) inTrouble(kind, { until });
  }
  /** What has no name for the patron is written down with the program's own words, so that it can be found out. */
  function stops({ error, text, until }: Omit<Extract<Heard, { is: 'trouble' }>, 'is'>): void {
    const kind = kindOfError(error, text);
    if (kind === 'other') console.error(`${clockText(now())} a turn ended with an error: ${error || 'no name'}: ${masked(text).slice(0, 400) || 'no words'}`);
    inTrouble(kind, { until });
  }

  /** A turn is over, or the session: what it had of the inbox is done, or waits again. */
  function turnHad(broke?: Broke): void {
    const but = broke ? [] : [...unheard];
    unheard.clear();
    box.ended(broke, but).then((failed) => {
      for (const { id, why } of failed) write({ who: 'site', words: `Three turns broke off over one thing, so it is not handed over again (${id}): ${why}` });
    }).catch((e: Error) => console.error('the inbox:', e.message));
  }
  function brokeBy({ error, text, until }: Extract<Heard, { is: 'trouble' }>): Broke {
    if (isLostSession(text)) return { why: 'the old session was lost', lost: true };
    const kind = kindOfError(error, text);
    return { why: whyBroke(kind, masked(text)), kind, until };
  }
  /** What the inbox holds is done only when the turn that had it has ended well. */
  function hearMail(h: Heard): void {
    if (h.is === 'thinks' && h.anew) unheard.clear();
    else if (h.is === 'rests') turnHad();
    else if (h.is === 'trouble') turnHad(brokeBy(h));
    else if (h.is === 'ended') turnHad({ why: 'the director\u2019s session ended' });
  }

  const asked = () => [...open.values()].map((a) => a.asked);
  function ask(a: Asks): void {
    const wish = asking({ tool: a.tool, input: a.input, root, maker: a.maker, outside: a.outside });
    const { id } = write({ who: 'director', kind: 'question', words: wish.words });
    open.set(id, { ...a, asked: { id, ...wish, ...(a.forGood ? { forGood: openSigns(a.forGood) } : {}) } });
    stand({ asked: asked() });
  }
  function withdraw(id: string): void {
    for (const [mine, a] of open) if (a.id === id) open.delete(mine);
    stand({ asked: asked() });
  }

  /** The session is gone: nothing it asked can be answered any more. */
  function gone(): void {
    session = undefined;
    reaching.heard();
    steps.over(true);
    size.gone();
    open.clear();
    nobody();
    stand({ state: 'asleep', atWork: [], asked: [] });
  }
  /** The session they talked in cannot be opened again. */
  function beginAnew(): void {
    session?.end();
    gone();
    kept.write({});
    write({ who: 'site', words: 'The old session could not be opened again, so a new director has begun. It reads the pages of the film and this talk first.' });
    void handOver();
  }
  /** A session keeps the window it was started with. At rest, with nothing beside it, the same one is opened anew with the other. */
  function renew(): void {
    const quiet = () => standing.state === 'resting' && !inWork().length && !open.size;
    if (far() || !otherWindow || !quiet() || !kept.read().session) return;
    inLine(async () => {
      if (!otherWindow || !session || !quiet()) return;
      nobody();
      session.end();
      session = undefined;
      if (await running()) size.look();
    });
  }
  /** The model they chose, at the end of a turn. Words that come meanwhile wait for it. */
  function settle(): void {
    if (far() || !session || !pair.waits() || standing.state !== 'resting') return;
    inLine(async () => {
      if (!session || standing.state !== 'resting') return;
      await pair.settle(session);
      size.look();
    });
  }
  /** Where each account keeps its talks. */
  const folderOf = (one: InUse) => one.folder ?? standardFolder(process.env, homedir());
  const wanted = new Map<string, InUse>();
  /** the talk is being opened on another account: what goes wrong now belongs to the move */
  let opening = false;
  /** the account before, until the new one has answered once */
  let proving: { from: InUse; makers: Laid[] } | undefined;
  const wind = winding({
    uses: () => readInUse(root).id, standing: (late) => leaving(late), across: (id) => !!(wanted.get(id)?.outside ?? far()), inHand: () => inHand > 0 || !!starting, now: () => now().getTime(), ...moves,
    async hinders(id) { return wanted.get(id)?.outside ? undefined : (await (moves.ask ?? ((folder) => askAccount(root, folder)))(wanted.get(id)?.folder)).state === 'signed-out' ? 'this account is not signed in' : undefined; },
    tell: (words) => { moved = [moved, words].filter(Boolean).join('\n\n'); inLine(() => handOver(null)); }, stopOne: async (id) => { await session?.stopOne(id); },
    show: (news) => stand({ account: news }),
    move: (id, makers) => new Promise((done) => inLine(async () => done(await moveTo(wanted.get(id) ?? { id }, makers).catch((e: Error) => masked(e.message))))),
  });
  wind.news();
  /** One from outside may be away, or not answer in time: nobody waits for it for ever. */
  function leaving(late = false): Standing {
    return far() && (late || standing.outside?.away) ? { ...standing, state: 'resting', atWork: [] } : { ...standing, atWork: inWork() };
  }
  /** Opens the same talk on this account. Fails where it does not open whole. */
  async function openOn(one: InUse): Promise<void> {
    session?.end();
    session = undefined;
    steps.over(true);
    nobody();
    stand({ atWork: [], asked: [] });
    writeInUse(root, one);
    const here = await running();
    let late: ReturnType<typeof setTimeout> | undefined;
    const size = await Promise.race([here?.size(), new Promise<undefined>((r) => { late = setTimeout(r, MOVED, undefined); })]).catch(() => undefined).finally(() => clearTimeout(late));
    if (!here || !size) throw new Error('the talk could not be opened there');
  }
  async function moveTo(to: InUse, makers: Laid[]): Promise<string | undefined> {
    const from = readInUse(root);
    if (to.outside || from.outside) return moveAcross(from, to, makers);
    const { session: talk } = kept.read();
    const ran = !!session;
    if (!talk) { session?.end(); session = undefined; writeInUse(root, to); if (ran) stand({ state: 'asleep' }); return undefined; }
    try {
      await (moves.carry ?? carrySession)(talk, folderOf(from), folderOf(to));
      if (!ran) { writeInUse(root, to); moved = arrivedWords([]); return undefined; }
      opening = true;
      await openOn(to);
      opening = false;
    } catch (e) {
      const why = masked((e as Error).message).replace(/\.$/, '');
      await goBack(from, makers, why, ran);
      return why;
    }
    stand({ state: 'resting', trouble: undefined });
    size.look();
    // What waited for the plan of the old account need not wait any longer.
    await box.hurry();
    proving = { from, makers };
    moved = arrivedWords(makers);
    if (makers.length) await handOver();
    return undefined;
  }
  /** Between our own session and a director from outside. Our session stays where it is, and is gone on with when they come back to it. */
  async function moveAcross(from: InUse, to: InUse, makers: Laid[]): Promise<string | undefined> {
    const { session: ours, lent } = kept.read();
    if (ours && !to.outside && lent && !samePlace(lent.lives, folderOf(to))) {
      try { await (moves.carry ?? carrySession)(ours, lent.lives, folderOf(to)); } catch (e) { return masked((e as Error).message).replace(/\.$/, ''); }
    }
    if (standing.state === 'working') turnHad({ why: 'another director took over', lost: true });
    session?.end();
    gone();
    stand({ trouble: undefined, outside: undefined });
    const since = lent ? lent.since : talk.read().at(-1)?.id;
    const lives = lent?.lives ?? folderOf(from);
    keep({ busy: false, makers: [], lent: to.outside || lent ? { lives: to.outside ? lives : folderOf(to), ...(since ? { since } : {}) } : undefined });
    if (to.outside) emptyMailbox(root);
    writeInUse(root, to);
    await box.hurry();
    moved = leftWords(makers);
    if (to.outside || unanswered(talk.read()).length || makers.length) await handOver();
    return undefined;
  }
  /** The old account has its talk as it was: nothing was taken away there. */
  async function goBack(from: InUse, makers: Laid[], why: string, ran: boolean): Promise<void> {
    opening = false;
    proving = undefined;
    moved = '';
    if (readInUse(root).id !== from.id || (ran && !session)) { session?.end(); session = undefined; writeInUse(root, from); if (ran) await running(); }
    stand({ state: session ? 'resting' : 'asleep', trouble: session ? undefined : standing.trouble });
    await box.hurry();
    if (!makers.length && !(ran && unanswered(talk.read()).length)) return;
    moved = stayedWords(makers, why);
    await handOver();
  }
  /** The first turn there shows whether the login is taken. */
  function proves(h: Heard): boolean {
    if (opening && (h.is === 'ended' || h.is === 'trouble')) return false;
    if (!proving) return true;
    if (h.is === 'trouble' && ['login', 'limit'].includes(kindOfError(h.error, h.text))) {
      const { from, makers } = proving;
      const why = kindOfError(h.error, h.text) === 'login' ? 'Claude did not take its login' : 'its plan is used up too';
      proving = undefined;
      keep({ busy: false });
      inLine(async () => { await goBack(from, makers, why, true); wind.failed(why); });
      return false;
    }
    if (h.is === 'thinks' || h.is === 'says' || h.is === 'does') proving = undefined;
    return true;
  }
  function hear(h: Heard): void {
    hearMail(h);
    if (!proves(h)) return;
    if (h.is === 'rests' || h.is === 'trouble' || h.is === 'ended') turnEnds?.();
    if ((h.is === 'thinks' && h.anew) || h.is === 'rests' || h.is === 'trouble') reaching.heard();
    if (h.is === 'rests' || h.is === 'trouble') steps.over();
    if (h.is === 'session' || h.is === 'thinks' || h.is === 'did') size.works();
    if (h.is === 'outside') { const { is: _, ...how } = h; stand({ outside: { name: far()?.name ?? '', ...how } }); }
    else if (h.is === 'session') keep({ session: h.id });
    else if (h.is === 'works') stand({ state: 'working', trouble: undefined });
    else if (h.is === 'thinks') stand({ state: 'working', doing: undefined, trouble: undefined });
    else if (h.is === 'writes') stand({ state: 'working', doing: writing(h.tool) });
    else if (h.is === 'says') { const words = h.words.replace(QUIET, '').trim(); if (words) write({ who: 'director', words }); }
    else if (h.is === 'does') { steps.does(h, lastSaid); if (!h.by) stand({ state: 'working', doing: masked(doing(h.tool, h.input, root)) }); }
    else if (h.is === 'did') steps.did(h);
    else if (h.is === 'compacting') { size.hear(h); if (h.on) stand({ state: 'working', doing: SHORTENS }); }
    else if (h.is === 'compacted') size.done(h);
    else if (h.is === 'atWork') { atWork(h.list); renew(); }
    else if (h.is === 'asks') ask(h);
    else if (h.is === 'withdrawn') withdraw(h.id);
    else if (h.is === 'retries') triesAgain(h);
    else if (h.is === 'rests') { keep({ busy: false }); stand(size.rests() ? { state: 'working', doing: SHORTENS, trouble: undefined } : { state: 'resting', trouble: undefined }); settle(); renew(); }
    else if (isLostSession(h.text)) beginAnew();
    else if (h.is === 'trouble') { keep({ busy: false }); size.rests(false); stand({ state: 'resting' }); stops(h); settle(); }
    else {
      // What went wrong before it ended says more than that it ended.
      const known = standing.trouble;
      gone();
      if (!known) stops({ error: '', text: h.text });
    }
  }

  async function start(): Promise<Session | undefined> {
    const outside = far();
    const { session: resume, busy, makers = [], lent } = kept.read();
    const all = talk.read();
    const open = unanswered(all);
    const old = all.filter((s) => !open.includes(s));
    // The mailbox lies on the disk: one from outside is told only once who it is, and nothing broke off for it.
    if (outside) before = lent?.given === undefined ? firstWords(old, file) : '';
    else before = !resume ? firstWords(old, file) : lent ? backWords(after(old, lent.since), file) : busy || makers.length ? afterCut(makers, open) : '';
    otherWindow = false;
    // Only news of the session that runs now is heard.
    let mine: Session | undefined;
    const early: Heard[] = [];
    try {
      if (outside && !outsider) throw new Error('a director from outside cannot be reached here');
      const first = outside ? undefined : pair.first(!!resume);
      mine = await (outside ? outsider! : runner)({ folder: root, instructions: instructions(outside), ...(outside ? { anew: () => instructions(far()), journal: outside.journal } : {}), resume: outside ? undefined : resume, model: first?.model ?? model, effort: first?.effort, neverAsks, account: readInUse(root).folder, compactAt: chosen.read(), ...(crew ? { crew } : {}) }, (h) => { if (!mine) early.push(h); else if (session === mine) hear(h); });
    } catch (e) {
      stand({ state: 'asleep' });
      inTrouble(kindOfError('', `${(e as NodeJS.ErrnoException).code ?? ''} ${(e as Error).message}`));
      return undefined;
    }
    session = mine;
    for (const h of early) hear(h);
    if (session && !outside) await pair.settle(session);
    return session;
  }
  function running(): Promise<Session | undefined> {
    if (session) return Promise.resolve(session);
    return starting ??= start().finally(() => { starting = undefined; });
  }
  /** Theirs that have no answer, and that do not lie in the mailbox of one outside already. */
  function notGiven(): Said[] {
    const [all, { lent }] = [talk.read(), kept.read()];
    const open = unanswered(all);
    return far() && lent?.given ? open.filter((s) => after(all, lent.given).includes(s)) : open;
  }
  /**
   * Hands over what the inbox holds that is due, and with it their words that have no answer yet. Where a session runs
   * already: only `one` of theirs, or none (`null`).
   */
  async function handOver(one?: Said | null): Promise<void> {
    const ran = !!session;
    const atIt = ran && standing.state === 'working';
    stand({ state: 'working', trouble: undefined });
    const here = await running();
    if (!here) return box.hold();
    const theirsNow = !ran || one === undefined ? notGiven() : one ? [one] : [];
    // A film that cannot be read keeps no words back.
    const theirs = await Promise.all(theirsNow.map(async (s) => handed(s, s.on && await moment(s.on).catch(() => undefined), atIt)));
    if (session !== here) return;
    // Nor does an inbox that cannot be read.
    const mail = await box.take().catch((e: Error) => { console.error('the inbox:', e.message); return undefined; });
    if (session !== here) return;
    const words = [before, moved, mail?.words, ...theirs].filter(Boolean).join('\n\n');
    before = moved = '';
    if (!words) return atIt ? undefined : stand({ state: 'resting' });
    const { lent } = kept.read();
    keep({ busy: true, makers: inWork().filter((t) => t.maker).map((t) => t.what), lent: far() ? { lives: folderOf({ id: '' }), ...lent, given: theirsNow.at(-1)?.id ?? lent?.given ?? '' } : undefined });
    if (atIt) for (const id of mail?.ids ?? []) unheard.add(id);
    // Another program works on tokens of its own.
    here.send([words, far() ? undefined : crew?.toDirector('words')].filter(Boolean).join('\n\n'), whose(theirsNow));
    if (atIt && one) reaching.sent();
  }
  // One after another: words that come while the session is being started wait for it.
  let line: Promise<unknown> = Promise.resolve();
  let inHand = 0;
  const inLine = (job: () => Promise<void>) => {
    inHand++;
    line = line.then(job).catch((e) => { console.error('the director:', (e as Error).message); stand({ state: session ? 'resting' : 'asleep' }); inTrouble('other'); }).finally(() => { inHand--; });
  };

  /** Hands over what the inbox holds that is due. */
  function look(): void {
    if (box.has()) inLine(async () => { if (box.has()) await handOver(null); });
  }

  return {
    look,
    /** A line of the site in the talk; it wakes nobody. */
    note(words: string): void { write({ who: 'site', words }); },
    /** Writes it down, then hands it on. The same `id` sent again changes nothing. */
    say(words: string, more: SayMore): Said {
      const known = talk.read().find((s) => s.id === more.id);
      if (known) return known;
      const said = write({ who: 'patron', words, ...more });
      inLine(async () => { if (session || unanswered(talk.read()).some((s) => s.id === said.id)) await handOver(said); });
      return said;
    },
    /** False: it is not open any more. */
    answer(id: string, yes: boolean, forGood = false): boolean {
      const a = open.get(id);
      if (!a) return false;
      const always = yes && forGood ? a.asked.forGood : undefined;
      open.delete(id);
      write({ who: 'patron', kind: 'answer', to: id, yes, words: always ? masked(`Yes, and don't ask again for ${always}`) : yes ? 'Yes' : 'No' });
      stand({ asked: asked() });
      a.answer(yes, !!always);
      return true;
    },
    async stop(): Promise<void> {
      if (!session || standing.state !== 'working' || turnEnds) return;
      const outside = far();
      if (outside) { await session.stop(); write({ who: 'site', words: `${outside.name} is told to stop with its next command.` }); return; }
      const [ends, mine] = [new Promise<void>((r) => { turnEnds = r; }), session];
      let late: ReturnType<typeof setTimeout> | undefined;
      try {
        await mine.stop();
        await Promise.race([ends, new Promise((r) => { late = setTimeout(r, STOP_WAITS); })]);
      } finally { clearTimeout(late); turnEnds = undefined; }
      write({ who: 'site', words: 'Stopped.' });
      if (session !== mine || size.runs()) return;
      keep({ busy: false });
      stand({ state: 'resting' });
      settle();
    },
    compactAt(tokens: number | null): void { size.choose(tokens); otherWindow = !!session && !far(); renew(); },
    /** At rest it holds at once, else from the end of the turn. A director who sleeps is not woken for it. */
    choose(chosen: Pair): void { pair.choose(chosen); settle(); },
    /** The makers save and end first; then the talk moves over. False: it is moving already. */
    useAccount(id: string, folder?: string, outside?: Outside): boolean {
      wanted.set(id, { id, ...(folder ? { folder } : {}), ...(outside ? { outside } : {}) });
      const going = wind.use(id);
      // Who sleeps has nothing to save: it ends at once.
      if (wind.going()) crew?.release();
      return going;
    },
    stayOnAccount: (): boolean => wind.stay(),
    /** At rest it goes at once, in the middle of a turn when that turn ends. A talk that never began has nothing to make shorter. */
    compact(): void {
      if (standing.state === 'working') return size.ask(true);
      if (far() || (!session && !kept.read().session)) return;
      stand({ state: 'working', doing: SHORTENS });
      inLine(async () => { if (await running()) size.ask(false); });
    },
    async stopOne(id: string): Promise<void> {
      crew?.release(id);
      await session?.stopOne(id);
    },
    again(): void {
      box.hurry().catch((e: Error) => console.error('the inbox:', e.message));
      inLine(() => handOver());
    },
    /** With the start of its program: work that was cut off goes on, and what waits is handed over; else nothing is started before they write. */
    wake(): void {
      // One from outside may speak first: it is listened to from the start.
      if (far()) { inLine(async () => { await running(); if (notGiven().length) await handOver(); }); look(); }
      else if (cutOff(kept.read(), talk.read())) inLine(() => handOver());
      else look();
    },
    /** Nothing is lost if its program ends now: no turn, no maker, no program it left running, no question, no words on the way. What one outside has in hand goes on without us, and its mailbox lies on the disk. */
    idle: (): boolean => !wind.going() && !inHand && !starting && !open.size && (!!far() || (standing.state !== 'working' && !inWork().length)),
    end(): void {
      wind.end();
      crew?.release();
      if (!session) return;
      session.end();
      session = undefined;
      steps.over(true);
      reaching.heard();
    },
    read: () => talk.read(),
    /** As it stands now, and then each change, until the returned function is called. */
    listen(page: (news: News) => void): { standing: Standing; stop(): void } {
      pages.add(page);
      return { standing, stop: () => pages.delete(page) };
    },
  };
}
export type Director = ReturnType<typeof director>;
