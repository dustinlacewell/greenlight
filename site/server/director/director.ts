/**
 * The one lasting talk with the director of this production. Each word is written down before it is handed on; the
 * session is started with the first words, gone on with after a restart, and begun anew when it is lost. It runs in a
 * program of its own (host.ts), so that the site can be started again beneath it.
 */
import { randomBytes } from 'node:crypto';
import type { Asked, News, Said, Standing, TroubleKind } from '../../shared/director.ts';
import type { Pair } from '../../shared/models.ts';
import { clockText } from '../write/notes.ts';
import { afterCut, firstWords, handed } from './hand.ts';
import { asking, doing, openSigns, SHORTENS, writing } from './in-words.ts';
import { QUIET } from './hour.ts';
import { cutOff, type Keeper, type Kept, type Talk } from './keep.ts';
import { masked } from './mask.ts';
import type { MomentOf } from './moment.ts';
import { pairFile, pairs } from './pair.ts';
import type { SayMore } from './link.ts';
import { reach } from './reach.ts';
import type { Heard, Runner, Session } from './runner.ts';
import { chosenIn, sizes } from './size.ts';
import { addStep } from './steps-file.ts';
import { stepper } from './steps.ts';
import { unanswered } from './talk.ts';
import { isLostSession, kindOfError, troubleOf } from './trouble.ts';

export interface Parts {
  root: string;
  runner: Runner;
  talk: Talk;
  kept: Keeper;
  model: string;
  neverAsks?: boolean;
  /** the talk's path from the top of the production */
  file: string;
  instructions(): string;
  moment?: MomentOf;
  now?: () => Date;
}
type Asks = Extract<Heard, { is: 'asks' }>;
/** the program answers a stop at once, and what he had said by then comes a moment later */
const STOP_WAITS = 5000;
const newId = () => `m-${randomBytes(6).toString('hex')}`;

export function director({ root, runner, talk, kept, model, neverAsks = false, file, instructions, moment = async () => undefined, now = () => new Date() }: Parts) {
  const pages = new Set<(news: News) => void>();
  const open = new Map<string, Asks & { asked: Asked }>();
  let standing: Standing = { state: 'asleep', atWork: [], asked: [] };
  let session: Session | undefined;
  let starting: Promise<Session | undefined> | undefined;
  /** they pressed Stop, and the end of his turn has not come yet */
  let turnEnds: (() => void) | undefined;
  /** what the next session must be told before their words */
  let before = '';
  /** they chose another size for its memory than this session was started with */
  let otherWindow = false;
  // Where a step cannot be let go of, their words wait for its end, as they always did.
  const reaching = reach(() => { session?.letGo().catch(() => reaching.heard()); });

  /** the last line of the talk: what is done now stands under it */
  let lastSaid = talk.read().at(-1)?.id;

  const tell = (news: News) => { for (const page of pages) page(news); };
  const keep = (change: Kept) => kept.write({ ...kept.read(), ...change });
  /** What a maker does changes every few seconds; who they are, seldom. */
  function keepMakers(list: Standing['atWork']): void {
    const makers = list.filter((t) => t.maker).map((t) => t.what);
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
    const quiet = () => standing.state === 'resting' && !standing.atWork.length && !open.size;
    if (!otherWindow || !quiet() || !kept.read().session) return;
    inLine(async () => {
      if (!otherWindow || !session || !quiet()) return;
      session.end();
      session = undefined;
      if (await running()) size.look();
    });
  }
  /** The model they chose, at the end of a turn. Words that come meanwhile wait for it. */
  function settle(): void {
    if (!session || !pair.waits() || standing.state !== 'resting') return;
    inLine(async () => {
      if (!session || standing.state !== 'resting') return;
      await pair.settle(session);
      size.look();
    });
  }
  function hear(h: Heard): void {
    if (h.is === 'rests' || h.is === 'trouble' || h.is === 'ended') turnEnds?.();
    if ((h.is === 'thinks' && h.anew) || h.is === 'rests' || h.is === 'trouble') reaching.heard();
    if (h.is === 'rests' || h.is === 'trouble') steps.over();
    if (h.is === 'session' || h.is === 'thinks' || h.is === 'did') size.works();
    if (h.is === 'session') keep({ session: h.id });
    else if (h.is === 'works') stand({ state: 'working', trouble: undefined });
    else if (h.is === 'thinks') stand({ state: 'working', doing: undefined, trouble: undefined });
    else if (h.is === 'writes') stand({ state: 'working', doing: writing(h.tool) });
    else if (h.is === 'says') { const words = h.words.replace(QUIET, '').trim(); if (words) write({ who: 'director', words }); }
    else if (h.is === 'does') { steps.does(h, lastSaid); stand({ state: 'working', doing: masked(doing(h.tool, h.input, root)) }); }
    else if (h.is === 'did') steps.did(h);
    else if (h.is === 'compacting') { size.hear(h); if (h.on) stand({ state: 'working', doing: SHORTENS }); }
    else if (h.is === 'compacted') size.done(h);
    else if (h.is === 'atWork') { stand({ atWork: h.list }); keepMakers(h.list); renew(); }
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
    const { session: resume, busy, makers = [] } = kept.read();
    const all = talk.read();
    const open = unanswered(all);
    before = !resume ? firstWords(all.filter((s) => !open.includes(s)), file) : busy || makers.length ? afterCut(makers, open) : '';
    otherWindow = false;
    // Only news of the session that runs now is heard.
    let mine: Session | undefined;
    const early: Heard[] = [];
    try {
      const first = pair.first(!!resume);
      mine = await runner({ folder: root, instructions: instructions(), resume, model: first?.model ?? model, effort: first?.effort, neverAsks, compactAt: chosen.read() }, (h) => { if (!mine) early.push(h); else if (session === mine) hear(h); });
    } catch (e) {
      stand({ state: 'asleep' });
      inTrouble(kindOfError('', `${(e as NodeJS.ErrnoException).code ?? ''} ${(e as Error).message}`));
      return undefined;
    }
    session = mine;
    for (const h of early) hear(h);
    if (session) await pair.settle(session);
    return session;
  }
  function running(): Promise<Session | undefined> {
    if (session) return Promise.resolve(session);
    return starting ??= start().finally(() => { starting = undefined; });
  }
  /** Hands over all that has no answer yet, or only `one` where a session runs already. */
  async function handOver(one?: Said, aside = ''): Promise<void> {
    const ran = !!session;
    const atIt = ran && standing.state === 'working';
    stand({ state: 'working', trouble: undefined });
    const here = await running();
    if (!here) return;
    // A film that cannot be read keeps no words back.
    const theirs = await Promise.all((!ran || !(one || aside) ? unanswered(talk.read()) : one ? [one] : []).map(async (s) => handed(s, s.on && await moment(s.on).catch(() => undefined), atIt)));
    if (session !== here) return;
    const words = [before, aside, ...theirs].filter(Boolean).join('\n\n');
    before = '';
    if (!words) return stand({ state: 'resting' });
    keep({ busy: true, makers: standing.atWork.filter((t) => t.maker).map((t) => t.what) });
    here.send(words);
    if (atIt && one) reaching.sent();
  }
  // One after another: words that come while the session is being started wait for it.
  let line: Promise<unknown> = Promise.resolve();
  let inHand = 0;
  const inLine = (job: () => Promise<void>) => {
    inHand++;
    line = line.then(job).catch((e) => { console.error('the director:', (e as Error).message); stand({ state: session ? 'resting' : 'asleep' }); inTrouble('other'); }).finally(() => { inHand--; });
  };

  return {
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
      const [ends, mine] = [new Promise<void>((r) => { turnEnds = r; }), session];
      let late: ReturnType<typeof setTimeout> | undefined;
      try {
        await mine.stop();
        await Promise.race([ends, new Promise((r) => { late = setTimeout(r, STOP_WAITS); })]);
      } finally { clearTimeout(late); turnEnds = undefined; }
      write({ who: 'site', words: 'You stopped the director.' });
      if (session !== mine || size.runs()) return;
      keep({ busy: false });
      stand({ state: 'resting' });
      settle();
    },
    compactAt(tokens: number | null): void { size.choose(tokens); otherWindow = !!session; renew(); },
    /** At rest it holds at once, else from the end of the turn. A director who sleeps is not woken for it. */
    choose(chosen: Pair): void { pair.choose(chosen); settle(); },
    /** At rest it goes at once, in the middle of a turn when that turn ends. A talk that never began has nothing to make shorter. */
    compact(): void {
      if (standing.state === 'working') return size.ask(true);
      if (!session && !kept.read().session) return;
      stand({ state: 'working', doing: SHORTENS });
      inLine(async () => { if (await running()) size.ask(false); });
    },
    async stopOne(id: string): Promise<void> { await session?.stopOne(id); },
    /** What the site itself has to tell the director. It wakes it, and does not stand in the talk. */
    wakeWith(words: string): void { inLine(() => handOver(undefined, words)); },
    again(): void { inLine(() => handOver()); },
    /** With the start of its program: work that was cut off goes on; else nothing is started before they write. */
    wake(): void { if (cutOff(kept.read(), talk.read())) inLine(() => handOver()); },
    /** Nothing is lost if its program ends now: no turn, no maker, no program it left running, no question, no words on the way. */
    idle: (): boolean => !inHand && !starting && !open.size && standing.state !== 'working' && !standing.atWork.length,
    end(): void {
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
