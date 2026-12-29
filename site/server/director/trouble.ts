/** What went wrong, in one or two sentences that say what to do. Pure. */
import type { Trouble, TroubleKind } from '../../shared/director.ts';

const two = (n: number) => String(n).padStart(2, '0');
/** `until`: when the plan is free again, in epoch milliseconds. */
function again(until: number | undefined, now: Date): string {
  if (!until || until <= now.getTime()) return 'Try again later.';
  const d = new Date(until);
  const hour = `${two(d.getHours())}:${two(d.getMinutes())}`;
  return `It is free again ${d.toDateString() === now.toDateString() ? 'at' : `on ${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at`} ${hour}.`;
}

const WORDS: Record<Exclude<TroubleKind, 'limit' | 'taken'>, string> = {
  missing: 'The director needs Claude Code, and it is not installed here. Open a terminal in the folder "site" of Greenlight, type pnpm install, then start the site again.',
  login: 'Claude Code is not logged in on this computer. Open a terminal, type claude, and log in there. Then press "Try again".',
  network: 'The director cannot reach Claude. Is this computer on the internet? Your words are kept.',
  busy: 'Claude is overloaded just now. Your words are kept. Try again in a few minutes.',
  other: 'The director stopped, and did not say why. Your words are kept.',
};
export function troubleOf(kind: TroubleKind, { until, now = new Date(), where }: { until?: number; now?: Date; where?: string } = {}): Trouble {
  if (kind === 'limit') return { kind, words: `The limit of your Claude plan is reached. ${again(until, now)} Your words are kept.` };
  if (kind === 'taken') return { kind, words: `The director of this film runs already${where ? ` at ${where}` : ' in another site on this computer'}. Talk there, or stop that site first.` };
  return { kind, words: WORDS[kind] };
}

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
