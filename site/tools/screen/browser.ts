/** A headless Chrome under a profile of its own, and one tab of it spoken to over its debugging protocol. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const USUAL: Partial<Record<NodeJS.Platform, string>> = {
  win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
};
const CHROME = process.env.CHROME ?? USUAL[process.platform] ?? 'google-chrome';
export const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface Tab {
  send: (method: string, params?: object) => Promise<any>;
  /** the value of an expression in the page; a promise is waited for */
  run: (expression: string) => Promise<any>;
  errors: string[];
  close: () => Promise<void>;
}

/** What was asked over the line and waits for its answer. An answered call is forgotten, or it would keep all that came with it: each picture of a page. */
export function calls(post: (text: string) => void) {
  let id = 0;
  const waiting = new Map<number, (v: any) => void>();
  return {
    send: (method: string, params: object = {}) => new Promise<any>((r) => {
      waiting.set(++id, r);
      post(JSON.stringify({ id, method, params }));
    }),
    answered: (id: number, value: unknown) => {
      waiting.get(id)?.(value);
      waiting.delete(id);
    },
    open: () => waiting.size,
  };
}

/** `as`: a made-up host name that points at this machine, to see a page as a visitor from elsewhere does. `bars`: with the bars of what scrolls. */
export async function browser(profile: string, as?: string, bars = false): Promise<Tab> {
  mkdirSync(profile, { recursive: true });
  const portFile = join(profile, 'DevToolsActivePort');
  rmSync(portFile, { force: true });
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--disable-gpu', '--mute-audio',
    '--no-first-run', ...(bars ? [] : ['--hide-scrollbars']), ...(as ? [`--host-resolver-rules=MAP ${as} 127.0.0.1`] : []), 'about:blank'], { stdio: 'ignore' });
  const end = Date.now() + 30_000;
  while (!existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n')) {
    if (Date.now() > end) {
      chrome.kill();
      throw new Error(`no browser after 30 s. Is another run using ${profile}? Give this one --profile=<folder>.`);
    }
    await pause(100);
  }
  const debug = readFileSync(portFile, 'utf8').split('\n')[0];
  const tabs = (await (await fetch(`http://127.0.0.1:${debug}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
  const ws = new WebSocket(tabs.find((t) => t.type === 'page')!.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));

  const { send, answered } = calls((text) => ws.send(text));
  const errors: string[] = [];
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(String(m.data));
    if (d.id) answered(d.id, d.result ?? d.error);
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      errors.push(String(d.params.args[0]?.value ?? d.params.args[0]?.description));
    }
    // What the browser itself refuses, such as a script the page's policy does not allow.
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(`${d.params.entry.text} ${d.params.entry.url ?? ''}`);
  });
  const run = async (expression: string) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
  const close = async () => {
    await send('Browser.close');
    ws.close();
    await pause(800);
    chrome.kill();
  };
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  return { send, run, errors, close };
}
