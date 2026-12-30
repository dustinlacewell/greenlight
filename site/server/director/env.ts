/**
 * What the director's program is told of its surroundings. The login is whatever Claude Code finds by itself. Pure.
 */
type Env = Record<string, string | undefined>;

/** Of the names a running Claude session gives its programs, the ones a person sets by hand to say which login and which house. */
const THEIRS = /^CLAUDE_(CONFIG_DIR|CODE_(OAUTH_TOKEN|USE_\w+|SKIP_\w+_AUTH|GIT_BASH_PATH|API_KEY_\w+))$/;

/** Each of them would go before the login of the account that was chosen. */
const LOGINS = /^(CLAUDE_CODE_(OAUTH_TOKEN|API_KEY_\w+|USE_\w+)|ANTHROPIC_(API_KEY|AUTH_TOKEN))$/;

/**
 * The site's own password is not for the director. And when an agent started the site, the director is no part of that
 * agent's session: what marks it as one is taken off. `account`: the folder of the account it runs on; without one nothing is
 * set, and Claude Code finds the standard login by itself.
 */
export function directorsEnv(env: Env, account?: string): Env {
  const inSession = !!env['CLAUDECODE'];
  const own = Object.fromEntries(Object.entries(env).filter(([name]) =>
    name !== 'GREENLIGHT_PASSWORD' && !(inSession && /^CLAUDE(CODE$|_)/.test(name) && !THEIRS.test(name)) && !(account && LOGINS.test(name))));
  return account ? { ...own, CLAUDE_CONFIG_DIR: account } : own;
}
