/** What went wrong, in one or two sentences that say what to do. Pure. */
import type { Trouble, TroubleKind } from '../../shared/director.ts';

const two = (n: number) => String(n).padStart(2, '0');
/** `until`: when the plan is free again, in epoch milliseconds. */
function again(until: number | undefined, now: Date): string {
  if (!until || until <= now.getTime()) return 'Retry later.';
  const d = new Date(until);
  const hour = `${two(d.getHours())}:${two(d.getMinutes())}`;
  return `Resets ${d.toDateString() === now.toDateString() ? 'at' : `on ${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at`} ${hour}.`;
}

const WORDS: Record<Exclude<TroubleKind, 'limit'>, string> = {
  missing: 'Claude Code is not installed. Run pnpm install in the folder "site" of Greenlight, then restart the site.',
  login: 'Claude Code is signed out. Run claude in a terminal and sign in, then press Retry.',
  network: 'No connection to Claude. Your message is kept.',
  busy: 'Claude is overloaded. Your message is kept. Retry in a few minutes.',
  program: 'The director does not start. See greenlight/director/host.log in the cache folder.',
  other: 'The director stopped without a reason. Your message is kept.',
};
export function troubleOf(kind: TroubleKind, { until, now = new Date() }: { until?: number; now?: Date } = {}): Trouble {
  if (kind === 'limit') return { kind, words: `Usage limit reached. ${again(until, now)} Your message is kept.`, ...(until ? { until } : {}) };
  return { kind, words: WORDS[kind] };
}

/** In a few words, for who had it before. */
export const whyBroke = (kind: TroubleKind, text = ''): string => ({
  limit: 'the usage limit was reached', login: 'Claude was signed out', network: 'there was no connection to Claude', busy: 'Claude was overloaded',
  missing: 'Claude Code is not installed', program: 'the director did not start', other: text.slice(0, 120) || 'no reason was given',
}[kind]);

const LOGIN = ['authentication_failed', 'oauth_org_not_allowed', 'account_on_hold', 'verification_required', 'cloud_credential_error'];
/** `error`: the name Claude Code gives it, `text`: what it says beside it. */
export function kindOfError(error: string, text = ''): TroubleKind {
  if (LOGIN.includes(error) || /not logged in|\/login|invalid api key/i.test(text)) return 'login';
  if (error === 'rate_limit' || error === 'billing_error' || /usage limit|hit your .*limit|credit balance/i.test(text)) return 'limit';
  if (/ENOENT|native (cli )?binary|executable not found|Cannot find (package|module)|ERR_MODULE_NOT_FOUND/i.test(text)) return 'missing';
  if (/ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|connection error|unable to connect|fetch failed|network|socket/i.test(text)) return 'network';
  if (error === 'overloaded' || error === 'server_error') return 'busy';
  return 'other';
}
export const isLostSession = (text: string): boolean => /no conversation found/i.test(text);
