/** The line to the director: what was said, how things stand, and the few things one can do. It mends itself when it breaks. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { TOKEN_HEADER, type News, type Said, type Standing } from '../../shared/director.ts';
import type { Models, Pair } from '../../shared/models.ts';
import { joined as withNew, type Step } from '../../shared/steps.ts';
import { bring, settle } from '../pictures/bring.ts';
import { outbox, type Outgoing } from './outbox.ts';
import { joined, renewed } from './rows.ts';

export interface Talk {
  said: Said[];
  /** what the director did between two messages */
  steps: Step[];
  earlier: boolean;
  standing?: Standing;
  lost: boolean;
  /** why there is no talk here at all */
  refused: string;
  deeds: Deeds;
}
export interface Deeds {
  send(one: Outgoing): Promise<void>;
  answer(id: string, yes: boolean, forGood?: boolean): Promise<void>;
  stop(): Promise<void>;
  stopOne(id: string): Promise<void>;
  again(): Promise<void>;
  /** the talk is made shorter by itself when it holds so many tokens */
  compactAt(tokens: number): Promise<void>;
  compact(): Promise<void>;
  /** another model or effort; the answer is the grid as it stands then */
  chooseModel(pair: Pair): Promise<Models>;
  older(): Promise<void>;
}
const DOOR = '/api/director/';
const NOT_THERE = 'The site does not answer. Is it still running?';

export function useTalk(): Talk {
  const [said, setSaid] = useState<Said[]>([]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [earlier, setEarlier] = useState(false);
  const [standing, setStanding] = useState<Standing>();
  const [lost, setLost] = useState(false);
  const [refused, setRefused] = useState('');
  const token = useRef('');
  const held = useRef(said);
  held.current = said;

  const deeds = useMemo<Deeds>(() => {
    async function post(what: string, body: object): Promise<any> {
      let answer: Response;
      try {
        answer = await fetch(DOOR + what, { method: 'POST', headers: { 'Content-Type': 'application/json', [TOKEN_HEADER]: token.current }, body: JSON.stringify(body) });
      } catch { throw new Error(NOT_THERE); }
      const told = await answer.json().catch(() => ({}));
      if (!answer.ok) throw new Error(told.error ?? `the server said ${answer.status}`);
      return told;
    }
    return {
      async send(one) {
        outbox.mark(one.id);
        try {
          const pictures = await bring(one.pictures);
          const { said: written } = await post('say', { id: one.id, words: one.words, to: one.to, on: one.on, pictures });
          setSaid((here) => joined(here, [written]));
          outbox.drop(one.id);
          settle(one.pictures);
        } catch (e) { outbox.mark(one.id, (e as Error).message); }
      },
      answer: (id, yes, forGood) => post('answer', { id, yes, forGood }),
      stop: () => post('stop', {}),
      stopOne: (id) => post('stop-one', { id }),
      again: () => post('again', {}),
      compactAt: (tokens) => post('compact-at', { tokens }),
      compact: () => post('compact', {}),
      chooseModel: (pair) => post('model', pair),
      async older() {
        const answer = await fetch(`${DOOR}earlier?before=${held.current[0]?.id}`);
        if (!answer.ok) return;
        const page = (await answer.json()) as { said: Said[]; earlier: boolean; steps?: Step[] };
        if (page.steps?.length) setSteps((here) => withNew(page.steps!, here));
        setSaid((here) => joined(page.said, here));
        setEarlier(page.earlier);
      },
    };
  }, []);

  useEffect(() => {
    let line: EventSource | undefined;
    let later: ReturnType<typeof setTimeout>;
    let alive = true;
    function hear(news: News): void {
      if (news.token) token.current = news.token;
      if (news.standing) setStanding(news.standing);
      if (news.steps?.length) setSteps((here) => withNew(here, news.steps!));
      const longer = !!news.whole && !!news.said && renewed(held.current, news.said).length > news.said.length;
      if (news.said) setSaid((here) => (news.whole ? renewed : joined)(here, news.said!));
      // Where more is held than came, it is known already whether there is anything before it.
      if (news.earlier !== undefined && !longer) setEarlier(news.earlier);
      // What did not arrive goes once more, in its order, now that the line stands.
      if (news.whole) void (async () => { for (const one of outbox.all()) await deeds.send(one); })();
    }
    /** A line that was refused does not say why: it is asked for once more in plain. */
    async function why(): Promise<void> {
      const gone = new AbortController();
      try {
        const answer = await fetch(`${DOOR}events`, { signal: gone.signal });
        if (answer.status === 403 && alive) setRefused(((await answer.json()) as { error?: string }).error?.replace(/^refused: /, '') ?? 'refused');
      } catch { /* the server is away */ } finally { gone.abort(); }
      if (alive) later = setTimeout(open, 4000);
    }
    function open(): void {
      line = new EventSource(`${DOOR}events`);
      line.onopen = () => { setLost(false); setRefused(''); };
      line.onmessage = (e) => hear(JSON.parse(e.data) as News);
      line.onerror = () => { setLost(true); if (line?.readyState === EventSource.CLOSED) void why(); };
    }
    // A phone that wakes up may have a dead line without knowing it.
    const wake = () => { if (!document.hidden) { clearTimeout(later); line?.close(); open(); } };
    document.addEventListener('visibilitychange', wake);
    open();
    return () => { alive = false; clearTimeout(later); line?.close(); document.removeEventListener('visibilitychange', wake); };
  }, [deeds]);
  return { said, steps, earlier, standing, lost, refused, deeds };
}
