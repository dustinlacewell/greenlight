/**
 * The login token that Cloudflare Access puts on every request it lets through, checked with Node's own crypto. The
 * tunnel alone is no proof: only a token that the team's own key signed, for this application, still good now.
 */
import { createPublicKey, verify, type webcrypto } from 'node:crypto';

type Key = webcrypto.JsonWebKey & { kid?: string };
export type Keys = (team: string) => Promise<Key[]>;
export interface Login { team: string; aud: string; keys: Keys }

const HELD = 300_000;
/** The public keys of a team, asked for once in five minutes, however many requests come at once. */
export function certsOfCloudflare(fetcher: typeof fetch = fetch): Keys {
  const held = new Map<string, { at: number; keys: Promise<Key[]> }>();
  const ask = async (team: string): Promise<Key[]> => {
    const answer = await fetcher(`https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`, { signal: AbortSignal.timeout(8000), redirect: 'error' });
    if (!answer.ok) throw new Error(`certs: ${answer.status}`);
    return ((await answer.json()) as { keys: Key[] }).keys;
  };
  return (team) => {
    const have = held.get(team);
    if (have && Date.now() - have.at < HELD) return have.keys;
    const keys = ask(team);
    held.set(team, { at: Date.now(), keys });
    keys.catch(() => held.delete(team));
    return keys;
  };
}

const part = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Record<string, unknown>;

/** Nothing: the token is good. Else why it is refused. Every doubt refuses. */
export async function refusal(token: string | undefined, { team, aud, keys }: Login, now = Date.now()): Promise<string | undefined> {
  if (!token) return 'no login token';
  try {
    const [h, p, sig, more] = token.split('.');
    if (!h || !p || !sig || more !== undefined) return 'not a token';
    const [head, body] = [part(h), part(p)];
    if (head.alg !== 'RS256') return 'wrong kind of signature';
    const jwk = typeof head.kid === 'string' ? (await keys(team)).find((k) => k.kid === head.kid) : undefined;
    if (!jwk) return 'signed with a key that is not the team\'s';
    const key = createPublicKey({ key: jwk, format: 'jwk' });
    if (!verify('RSA-SHA256', Buffer.from(`${h}.${p}`), key, Buffer.from(sig, 'base64url'))) return 'wrong signature';
    const t = now / 1000;
    if (typeof body.exp !== 'number' || body.exp <= t) return 'the token has expired';
    if (body.nbf !== undefined && !(typeof body.nbf === 'number' && body.nbf <= t + 60)) return 'the token is not yet good';
    if (!([] as unknown[]).concat(body.aud).includes(aud)) return 'the token is for another application';
    if (body.iss !== `https://${team}.cloudflareaccess.com`) return 'the token is from another team';
  } catch {
    return 'the token could not be checked';
  }
}
