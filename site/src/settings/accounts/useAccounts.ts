/** The accounts as the site knows them, asked for again while the window is open: soon while something is on its way. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Accounts, Checked } from '../../../shared/accounts.ts';
import { TOKEN_HEADER } from '../../../shared/director.ts';

const DOOR = '/api/director/';
const [SOON, LATER] = [1500, 15_000];
const NO_LINE = 'Site offline';

interface Deeds { 'account-add': { name: string; folder: string } | { name: string; outside: { journal?: string } }; 'account-change': { id: string; name: string; journal?: string }; 'account-remove': { id: string }; 'account-use': { id: string }; 'account-stay': object }
export interface Known {
  list?: Accounts;
  /** why there is no answer now */
  lost?: string;
  /** says no with a plain sentence */
  deed: <D extends keyof Deeds>(what: D, given: Deeds[D]) => Promise<Accounts>;
  check: (folder: string) => Promise<Checked>;
}

async function answerOf<T>(asked: Promise<Response>): Promise<T> {
  const answer = await asked.catch(() => { throw new Error(NO_LINE); });
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error((data as { error?: string }).error ?? `The site said ${answer.status}.`);
  return data as T;
}

export function useAccounts(): Known {
  const [list, setList] = useState<Accounts>();
  const [lost, setLost] = useState<string>();
  const token = useRef('');
  /** counts what was asked: an answer that was overtaken is not shown */
  const asked = useRef(0);
  const took = useCallback((next: Accounts) => { if (next.token) token.current = next.token; setList(next); setLost(undefined); }, []);
  const look = useCallback(async () => {
    const mine = ++asked.current;
    try {
      const next = await answerOf<Accounts>(fetch(`${DOOR}accounts`));
      if (mine === asked.current) took(next);
    } catch (e) { if (mine === asked.current) setLost((e as Error).message); }
  }, [took]);
  const send = useCallback(<T,>(what: string, given: object) =>
    answerOf<T>(fetch(DOOR + what, { method: 'POST', headers: { 'Content-Type': 'application/json', [TOKEN_HEADER]: token.current }, body: JSON.stringify(given) })), []);
  const deed: Known['deed'] = useCallback(async (what, given) => {
    asked.current++;
    const next = await send<Accounts>(what, given);
    asked.current++;
    took(next);
    return next;
  }, [send, took]);
  const check = useCallback((folder: string) => send<Checked>('account-check', { folder }), [send]);

  const soon = !list || !!lost || !!list.waiting || list.accounts.some((a) => a.looking);
  useEffect(() => { void look(); }, [look]);
  useEffect(() => {
    const beat = setInterval(() => { if (!document.hidden) void look(); }, soon ? SOON : LATER);
    return () => clearInterval(beat);
  }, [look, soon]);
  return { list, lost, deed, check };
}
