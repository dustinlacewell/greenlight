/**
 * The site with invented accounts, to look at the settings window in every state. It asks no Claude Code and opens no login.
 *   GREENLIGHT_PRODUCTION=<a copy of test/invented> GREENLIGHT_PORT=8799 node tools/settings/stand-in.ts <folder for its cache>
 * Then /director?keys&scene=six&settings=accounts; the scenes stand below. Each scene keeps what is done in it until the end.
 */
import react from '@vitejs/plugin-react';
import type { IncomingMessage } from 'node:http';
import { createServer, type Plugin } from 'vite';
import type { Account, Accounts, Checked, Waiting } from '../../shared/accounts.ts';
import { productionFiles } from '../../server/http/plugin.ts';

const [MINUTE, HOUR] = [60_000, 3600_000];
const now = Date.now();
const left = (five: number, week: number) => ({ used: week, resets: now + 40 * HOUR, five: { used: five, resets: now + 3 * HOUR } });
const account = (id: string, name: string, more: Partial<Account> = {}): Account =>
  ({ id, name, folder: `~/.claude-${id}`, inUse: false, state: 'signed-in', limits: left(12, 34), limitsAt: now, ...more });
const first = account('standard', 'Main', { folder: '~/.claude', fixed: true, inUse: true, limits: left(93, 81) });
const second = account('second', 'Second', { limits: left(6, 22) });
const out = account('second', 'Second', { state: 'signed-out', limits: undefined, command: "$env:CLAUDE_CONFIG_DIR = 'C:/Users/me/.claude-second'; claude /login" });
const moves = (more: Partial<Waiting>): Accounts => ({ accounts: [first, second], waiting: { to: 'second', step: 'saving', makers: 0, programs: 0, ...more } });

const SCENES: Record<string, () => Accounts> = {
  one: () => ({ accounts: [first] }),
  two: () => ({ accounts: [first, second] }),
  refused: () => ({ accounts: [first, second] }),
  out: () => ({ accounts: [first, out] }),
  six: () => ({ accounts: [first, second, out, account('w', 'The account with a very long name', { limits: left(100, 100) }),
    account('gone', 'Old laptop', { state: 'gone', limits: undefined }), account('new', 'Studio', { state: 'unknown', looking: true, limits: undefined })].map((a, i) => ({ ...a, id: i > 1 && a.id === 'second' ? 'third' : a.id })) }),
  unknown: () => ({ accounts: [first, { ...second, limits: undefined }] }),
  saving: () => moves({ step: 'saving', makers: 3, until: now + 5 * MINUTE }),
  asked: () => moves({ step: 'saving', asked: true }),
  moving: () => moves({ step: 'moving' }),
  failed: () => ({ accounts: [first, second], failed: 'The second account did not answer.' }),
};
const held = new Map<string, Accounts>();

async function given(req: IncomingMessage): Promise<Record<string, string>> {
  let text = '';
  for await (const part of req) text += part;
  return JSON.parse(text || '{}');
}
function check(folder: string, { accounts }: Accounts): Checked {
  const known = accounts.find((a) => a.folder === folder);
  if (known) return { answer: 'on-list', folder, name: known.name };
  if (/out/.test(folder)) return { answer: 'signed-out', folder, command: out.command };
  return { answer: /none/.test(folder) ? 'missing' : /other/.test(folder) ? 'not-claude' : 'found', folder };
}
/** One maker is done every two seconds, then it moves for two. */
function begin(scene: string, to: string): Accounts {
  const step = (makers: number) => {
    const list = held.get(scene)!;
    if (makers < 3 && !list.waiting) return;
    const done = makers < 0;
    held.set(scene, done ? { accounts: list.accounts.map((a) => ({ ...a, inUse: a.id === to })) } : { accounts: list.accounts, waiting: { to, makers, programs: 0, step: makers ? 'saving' : 'moving' } });
    if (!done) setTimeout(() => step(makers - 1), 2000);
  };
  step(3);
  return held.get(scene)!;
}
function change(what: string, body: Record<string, string>, scene: string): Accounts {
  const { accounts } = held.get(scene)!;
  if (what === 'use') return begin(scene, body.id);
  const next = what === 'add' ? [...accounts, account(String(accounts.length), body.name, { folder: body.folder, limits: undefined, looking: true })]
    : what === 'rename' ? accounts.map((a) => (a.id === body.id ? { ...a, name: body.name } : a))
      : what === 'remove' ? accounts.filter((a) => a.id !== body.id) : accounts;
  held.set(scene, { accounts: next });
  return held.get(scene)!;
}

const invented: Plugin = {
  name: 'invented-accounts',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const what = /^\/api\/director\/account(?:s|-(\w+))/.exec(req.url ?? '');
      if (!what) return next();
      const scene = new URL(req.headers.referer ?? 'http://x').searchParams.get('scene') ?? 'two';
      const say = (data: object, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
      if (scene === 'loading') return;
      if (scene === 'broken') return say({ error: 'The accounts could not be read.' }, 400);
      if (!held.has(scene)) held.set(scene, SCENES[scene]());
      if (!what[1]) return say(held.get(scene)!);
      void given(req).then((body) => {
        if (scene === 'refused') return say({ error: 'The list could not be written.' }, 400);
        return say(what[1] === 'check' ? check(body.folder, held.get(scene)!) : change(what[1], body, scene));
      });
    });
  },
};

const port = +(process.env.GREENLIGHT_PORT ?? 8799);
const server = await createServer({
  configFile: false, root: `${import.meta.dirname}/../..`, cacheDir: process.argv[2], plugins: [invented, react(), productionFiles(port)],
  server: { host: '127.0.0.1', port, strictPort: true, hmr: { port: port + 1 } },
});
await server.listen();
console.log(`http://127.0.0.1:${port}/director?keys&scene=two&settings=accounts`);
