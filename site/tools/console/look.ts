/**
 * Looks closely at a page of this machine: with a finger that goes down and stays, at any size.
 *   node tools/console/look.ts <picture.png> <url> [--size=1500x950] [--scale=1] [--clip=<selector>|x,y,w,h] [--with=<script.js>] <step> ...
 * --with: a script that runs before the page's own, such as one that answers for the server.
 * Steps: "over <sel>", "down <sel>", "up", "click <sel>", "wait <ms>", "tab" (the key), "type <words>", "run <javascript>", "shot <picture.png>".
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browser, pause, type Tab } from '../screen/browser.ts';

const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)([:/]|$)/;
export async function finger(tab: Tab) {
  let [x, y] = [0, 0];
  const mouse = (type: string, buttons: number) => tab.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
  const to = async (sel: string) => {
    const at = await tab.run(`(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    if (!at) throw new Error(`not found: ${sel}`);
    [x, y] = at;
    await mouse('mouseMoved', 0);
  };
  return { to, down: () => mouse('mousePressed', 1), up: () => mouse('mouseReleased', 0) };
}
const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const [out, url, ...steps] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!out || !LOCAL.test(url ?? '')) throw new Error('node look.ts <picture.png> <url of this machine> [step ...]');
const [width, height] = (flag('size') ?? '1500x950').split('x').map(Number);
const scale = Number(flag('scale') ?? 1);
const tab = await browser(join(tmpdir(), `greenlight-look-${process.pid}`), undefined, true);
try {
  const phone = width < 800;
  await tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: phone });
  if (phone) await tab.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const before = flag('with');
  if (before) await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(before, 'utf8') });
  await tab.send('Page.navigate', { url });
  await pause(1800);
  const hand = await finger(tab);
  const shot = async (to: string) => {
    const clip = flag('clip');
    const box = !clip ? undefined : /^[\d.]+,/.test(clip) ? clip.split(',').map(Number)
      : await tab.run(`(() => { const r = document.querySelector(${JSON.stringify(clip)}).getBoundingClientRect(); return [r.x - 14, r.y - 14, r.width + 28, r.height + 28]; })()`);
    const { data } = await tab.send('Page.captureScreenshot', { format: 'png', ...(box ? { clip: { x: Math.max(0, box[0]), y: Math.max(0, box[1]), width: box[2], height: box[3], scale: 1 } } : {}) });
    writeFileSync(to, Buffer.from(data, 'base64'));
  };
  for (const step of steps) {
    const [what, rest] = [step.split(' ')[0], step.slice(step.indexOf(' ') + 1)];
    if (what === 'over') await hand.to(rest);
    if (what === 'down') { await hand.to(rest); await hand.down(); }
    if (what === 'up') await hand.up();
    if (what === 'click') { await hand.to(rest); await hand.down(); await pause(140); await hand.up(); }
    if (what === 'wait') await pause(+rest);
    if (what === 'tab') for (const type of ['keyDown', 'keyUp']) await tab.send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    if (what === 'type') await tab.send('Input.insertText', { text: rest });
    if (what === 'run') console.log(await tab.run(rest));
    if (what === 'shot') await shot(rest);
    await pause(120);
  }
  await pause(400);
  await shot(out);
  if (tab.errors.length) console.log('ERRORS\n' + [...new Set(tab.errors)].join('\n').slice(0, 2500));
} finally { await tab.close(); }
