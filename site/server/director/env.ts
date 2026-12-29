/**
 * What the director's program is told of its surroundings. The login is whatever Claude Code finds by itself. Pure.
 */
type Env = Record<string, string | undefined>;

/** Of the names a running Claude session gives its programs, the ones a person sets by hand to say which login and which house. */
const THEIRS = /^CLAUDE_(CONFIG_DIR|CODE_(OAUTH_TOKEN|USE_\w+|SKIP_\w+_AUTH|GIT_BASH_PATH|API_KEY_\w+))$/;

/**
 * The site's own password is not for the director. And when an agent started the site, the director is no part of that
 * agent's session: what marks it as one is taken off.
 */
export function directorsEnv(env: Env): Env {
  const inSession = !!env['CLAUDECODE'];
  return Object.fromEntries(Object.entries(env).filter(([name]) =>
    name !== 'GREENLIGHT_PASSWORD' && !(inSession && /^CLAUDE(CODE$|_)/.test(name) && !THEIRS.test(name))));
}
