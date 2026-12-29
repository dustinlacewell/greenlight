/**
 * The one lasting talk with the director of this production. Each word is written down before it is handed on; the
 * session is started with the first words, gone on with after a restart, and begun anew when it is lost.
 */
import { randomBytes } from 'node:crypto';
import type { Asked, News, Point, Said, Standing, TroubleKind } from '../../shared/director.ts';
import { clockText } from '../write/notes.ts';
import { afterCut, firstWords, handed } from './hand.ts';
import { asking, doing, openSigns } from './in-words.ts';
import type { Keeper, Kept, Place, Talk } from './keep.ts';
import { masked } from './mask.ts';
import type { MomentOf } from './moment.ts';
import type { Heard, Runner, Session } from './runner.ts';
import { unanswered } from './talk.ts';
import { isLostSession, kindOfError, troubleOf } from './trouble.ts';

export interface Parts {
  root: string;
  runner: Runner;
  talk: Talk;
  kept: Keeper;
  place: Place;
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

export function director({ root, runner, talk, kept, place, model, neverAsks = false, file, instructions, moment = async () => undefined, now = () => new Date() }: Parts) {
  const pages = new Set<(news: News) => void>();
  const open = new Map<string, Asks & { asked: Asked }>();
  let standing: Standing = { state: 'asleep', atWork: [], asked: [] };
  let session: Session | undefined;
  let starting: Promise<Session | undefined> | undefined;
  /** they pressed Stop, and the end of his turn has not come yet */
  let turnEnds: (() => void) | undefined;
  /** what the next session must be told before their words */
  let before = '';

  const tell = (news: News) => { for (const page of pages) page(news); };
  const keep = (change: Kept) => kept.write({ ...kept.read(), ...change });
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
    tell({ said: [said] });
    return said;
  }
  const inTrouble = (kind: TroubleKind, more: Parameters<typeof troubleOf>[1] = {}) => stand({ trouble: troubleOf(kind, { now: now(), ...more }) });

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
    open.clear();
    place.leave();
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
  function hear(h: Heard): void {
    if (h.is === 'rests' || h.is === 'trouble' || h.is === 'ended') turnEnds?.();
    if (h.is === 'session') keep({ session: h.id });
    else if (h.is === 'works') stand({ state: 'working', trouble: undefined });
    else if (h.is === 'says') write({ who: 'director', words: h.words });
    else if (h.is === 'does') stand({ state: 'working', doing: masked(doing(h.tool, h.input, root)) });
    else if (h.is === 'atWork') { stand({ atWork: h.list }); keep({ makers: h.list.filter((t) => t.maker).map((t) => t.what) }); }
    else if (h.is === 'asks') ask(h);
    else if (h.is === 'withdrawn') withdraw(h.id);
    else if (h.is === 'retries') inTrouble(kindOfError(h.error, h.text), { until: h.until });
    else if (h.is === 'rests') { keep({ busy: false }); stand({ state: 'resting', trouble: undefined }); }
    else if (isLostSession(h.text)) beginAnew();
    else if (h.is === 'trouble') { keep({ busy: false }); stand({ state: 'resting' }); inTrouble(kindOfError(h.error, h.text), { until: h.until }); }
    else {
      // What went wrong before it ended says more than that it ended.
      const known = standing.trouble;
      gone();
      if (!known) inTrouble(kindOfError('', h.text));
    }
  }

  async function start(): Promise<Session | undefined> {
    const { session: resume, busy, makers = [] } = kept.read();
    const all = talk.read();
    const open = unanswered(all);
    before = !resume ? firstWords(all.filter((s) => !open.includes(s)), file) : busy || makers.length ? afterCut(makers, open) : '';
    // Only news of the session that runs now is heard.
    let mine: Session | undefined;
    const early: Heard[] = [];
    try {
      mine = await runner({ folder: root, instructions: instructions(), resume, model, neverAsks }, (h) => { if (!mine) early.push(h); else if (session === mine) hear(h); });
    } catch (e) {
      place.leave();
      stand({ state: 'asleep' });
      inTrouble(kindOfError('', `${(e as NodeJS.ErrnoException).code ?? ''} ${(e as Error).message}`));
      return undefined;
    }
    session = mine;
    for (const h of early) hear(h);
    return session;
  }
  function running(): Promise<Session | undefined> {
    if (session) return Promise.resolve(session);
    return starting ??= start().finally(() => { starting = undefined; });
  }
  /** Whoever has the director now, said on the page. */
  function elsewhere(): boolean {
    const holder = place.take(() => { session?.end(); gone(); inTrouble('taken'); });
    if (holder) inTrouble('taken', { where: holder.where });
    return !!holder;
  }
  /** Hands over all that has no answer yet, or only `one` where a session runs already. */
  async function handOver(one?: Said): Promise<void> {
    if (elsewhere()) return;
    const ran = !!session;
    stand({ state: 'working', trouble: undefined });
    const here = await running();
    if (!here) return;
    // A film that cannot be read keeps no words back.
    const theirs = await Promise.all((ran && one ? [one] : unanswered(talk.read())).map(async (s) => handed(s, s.on && await moment(s.on).catch(() => undefined))));
    if (session !== here) return;
    const words = [before, ...theirs].filter(Boolean).join('\n\n');
    before = '';
    if (!words) return stand({ state: 'resting' });
    keep({ busy: true, makers: standing.atWork.filter((t) => t.maker).map((t) => t.what) });
    here.send(words);
  }
  // One after another: words that come while the session is being started wait for it.
  let line: Promise<unknown> = Promise.resolve();
  const inLine = (job: () => Promise<void>) => { line = line.then(job).catch((e) => { console.error('the director:', (e as Error).message); stand({ state: session ? 'resting' : 'asleep' }); inTrouble('other'); }); };

  return {
    /** Why nothing can be said here: another site has the director. Words written here would lie in the talk with nobody to answer them. */
    taken(): string | undefined {
      const holder = session ? undefined : place.other();
      return holder && troubleOf('taken', { where: holder.where }).words;
    },
    /** Writes it down, then hands it on. The same `id` sent again changes nothing. */
    say(words: string, more: { id: string; pictures?: string[]; on?: Point }): Said {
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
      if (session !== mine) return;
      keep({ busy: false });
      stand({ state: 'resting' });
    },
    async stopOne(id: string): Promise<void> { await session?.stopOne(id); },
    again(): void { inLine(() => handOver()); },
    /** With the start of the site: work that was cut off goes on; else nothing is started before they write. */
    wake(): void {
      const { session: had, busy, makers } = kept.read();
      if (busy || makers?.length || (had && unanswered(talk.read()).length)) inLine(() => handOver());
    },
    end(): void {
      if (!session) return;
      session.end();
      session = undefined;
      place.leave();
    },
    read: () => talk.read(),
    /** As it stands now, and then each change, until the returned function is called. */
    listen(page: (news: News) => void): { standing: Standing; stop(): void } {
      const holder = session ? undefined : place.other();
      if (holder) standing = { ...standing, trouble: troubleOf('taken', { where: holder.where }) };
      else if (standing.trouble?.kind === 'taken') standing = { ...standing, trouble: undefined };
      pages.add(page);
      return { standing, stop: () => pages.delete(page) };
    },
  };
}
export type Director = ReturnType<typeof director>;
