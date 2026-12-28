/**
 * Screen pictures of any local page, at any size, taken with an installed Chrome under a profile of its own.
 *   node shots.ts <out-dir> <WxH> [--wait=<selector>] [--profile=<folder>] [--as=<host name>] [--scale=<n>] <name=URL> ...
 *   --as=visitor.test makes that name point at this machine: the page sees itself on another host.
 * The URL is a page on this machine (http://127.0.0.1:…, http://localhost:…, file:///…). Under 800 px wide it is a phone.
 * A URL may carry steps done before the picture: "!selector" clicks that element, "!selector~words" types into it,
 * "!^selector" scrolls it to the top of the box it lives in, "!*selector" presses the mouse in its middle (this also
 * reaches into another site's frame, such as a video player), "!+5" waits five seconds, "!?selector" prints its box.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { browser, pause, type Tab } from './browser.ts';

export interface Order { out: string; size: string; pages: string[]; wait?: string; profile?: string; as?: string; scale?: number }

const PROFILE = join(tmpdir(), 'greenlight-shots');
const LOCAL = /^(https?:\/\/(127\.0\.0\.1|localhost)([:/]|$)|file:\/\/\/)/;

/** Done when the page is loaded, the awaited element is there, the pictures in view have come, and nothing changes for 0.4 s: '' then, else what it still waited for after 20 s. */
const settled = (wait: string) => `new Promise((done) => {
  const end = Date.now() + 20000; let changed = Date.now(); let last = '';
  const eye = new MutationObserver((list) => { changed = Date.now(); const m = list[list.length - 1]; last = m.type + ' ' + (m.attributeName ?? '') + ' on ' + m.target.nodeName + '.' + (m.target.className ?? ''); });
  eye.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  // A lazy picture that is scrolled away inside its panel never comes: only what one sees is waited for.
  const sight = (i) => { const r = i.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    return r.width && x > 0 && x < innerWidth && y > 0 && y < innerHeight && document.elementsFromPoint(x, y).includes(i); };
  const look = () => {
    const picture = [...document.images].find((i) => !i.complete && sight(i));
    const waits = document.readyState !== 'complete' ? 'the page is still loading'
      : !document.querySelector(${JSON.stringify(wait)}) ? ${JSON.stringify(`there is no ${wait}`)}
      : picture ? 'a picture has not come: ' + picture.src
      : Date.now() - changed <= 400 ? 'something keeps changing: ' + last : '';
    if (!waits || Date.now() > end) { eye.disconnect(); done(waits); } else setTimeout(look, 100);
  };
  look(); })`;

/** The page's width, and every box in it that scrolls sideways. */
const SIDEWAYS = `JSON.stringify([document.documentElement.scrollWidth, [...document.querySelectorAll('body *')]
  .filter((x) => x.scrollWidth > x.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(x).overflowX))
  .map((x) => (x.className || x.tagName) + ' ' + x.scrollWidth + '>' + x.clientWidth)])`;

async function press(tab: Tab, selector: string): Promise<void> {
  const at = await tab.run(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect();
    return r && [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  if (!at) return console.log('not found:', selector);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await tab.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
  }
}

async function act(tab: Tab, step: string): Promise<void> {
  if (step.startsWith('+')) return pause(+step.slice(1) * 1000);
  if (step.startsWith('*')) return press(tab, step.slice(1));
  if (step.startsWith('?')) {
    return console.log(step.slice(1), await tab.run(`JSON.stringify([...document.querySelectorAll(${JSON.stringify(step.slice(1))})]
      .map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).concat(getComputedStyle(e).display); }))`));
  }
  const [target, typed] = step.split('~');
  const scroll = target.startsWith('^');
  const selector = scroll ? target.slice(1) : target;
  const deed = scroll ? 'scrollIntoView()' : typed === undefined ? 'click()' : 'focus()';
  const found = await tab.run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e?.${deed}; return !!e; })()`);
  if (!found) console.log('not found:', selector);
  else if (typed !== undefined) await tab.send('Input.insertText', { text: typed });
}

const local = (url: string, as?: string): boolean => LOCAL.test(url) || (!!as && URL.canParse(url) && new URL(url).hostname === as);

async function picture(tab: Tab, order: Order, spec: string): Promise<void> {
  const cut = spec.indexOf('=');
  const [name, [url, ...steps]] = [spec.slice(0, cut), spec.slice(cut + 1).split('!')];
  if (!local(url, order.as)) throw new Error(`not a page on this machine: ${url}`);
  const wait = order.wait ?? 'body';
  await tab.send('Page.navigate', { url });
  await pause(400);
  const waits = await tab.run(settled(wait));
  if (waits) console.log(name, `did not settle in 20 s: ${waits}`);
  for (const step of steps) {
    await act(tab, step);
    await pause(300);
    await tab.run(settled(wait));
  }
  await pause(500);
  const wide = await tab.run(SIDEWAYS);
  const shot = await tab.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(order.out, `${name}.png`), Buffer.from(shot.data, 'base64'));
  console.log(name, 'sideways:', wide);
}

export async function takePictures(order: Order): Promise<void> {
  const [width, height] = order.size.split('x').map(Number);
  if (!width || !height) throw new Error(`a size is <width>x<height>, not "${order.size}"`);
  mkdirSync(order.out, { recursive: true });
  const tab = await browser(order.profile ?? PROFILE, order.as);
  try {
    const phone = width < 800;
    await tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: order.scale ?? (phone ? 2 : 1), mobile: phone });
    if (phone) await tab.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    for (const spec of order.pages) await picture(tab, order, spec);
    if (tab.errors.length) console.log('ERRORS\n' + [...new Set(tab.errors)].join('\n').slice(0, 2000));
  } finally {
    await tab.close();
  }
}

export function orderFrom(args: string[]): Order {
  const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const [out, size, ...pages] = args.filter((a) => !a.startsWith('--'));
  if (!out || !size || pages.length === 0) throw new Error('node shots.ts <out-dir> <WxH> <name=URL> ...');
  return { out, size, pages, wait: flag('wait'), profile: flag('profile'), as: flag('as'), scale: Number(flag('scale')) || undefined };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  takePictures(orderFrom(process.argv.slice(2))).then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
}
