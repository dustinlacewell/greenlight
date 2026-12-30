/**
 * Films a hand that presses the keys of a page of this machine, picture by picture: the page's own clock is moved on by
 * one picture at a time, so that no picture is lost however long it takes to draw.
 *   node tools/console/hand.ts <film.mp4> <url> [--size=1500x950] [--clip=x,y,w,h] [--scale=2] [--fps=60] [--with=<script.js>] <step> ...
 * Steps: "to <selector> <ms>" moves the hand there; "down", "up", "wait <ms>", "run <javascript>" (before it, not filmed: "set <javascript>").
 * Needs ffmpeg.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browser, pause } from '../screen/browser.ts';

const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)([:/]|$)/;
const flag = (name: string, or = '') => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? or;
const [out, url, ...steps] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!out || !LOCAL.test(url ?? '')) throw new Error('node hand.ts <film.mp4> <url of this machine> <step> ...');
const [width, height] = flag('size', '1500x950').split('x').map(Number);
const [x0, y0, w, h] = flag('clip', `0,0,${width},${height}`).split(',').map(Number);
const [scale, fps] = [Number(flag('scale', '2')), Number(flag('fps', '60'))];
/** The clock of the page stands until it is told to go on; a hand is drawn where the pointer is, because a picture of a page has none. */
const CLOCK = `(() => {
  let now = 0; let calls = new Map(), id = 0; const real = performance.now.bind(performance); let held = false, base = 0;
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => held ? (calls.set(--id, f), id) : raf(f);
  window.cancelAnimationFrame = (n) => n < 0 ? calls.delete(n) : caf(n);
  const plays = new Set(), media = HTMLMediaElement.prototype, was = Object.getOwnPropertyDescriptor(media, 'paused').get, stop = media.pause;
  /* a film goes on with the clock too */
  const films = () => { for (const v of document.querySelectorAll('video')) if (!was.call(v)) { stop.call(v); plays.add(v); } Object.defineProperty(media, 'paused', { get() { return !plays.has(this); } });
    media.play = function () { plays.add(this); this.dispatchEvent(new Event('play')); return Promise.resolve(); }; media.pause = function () { plays.delete(this); this.dispatchEvent(new Event('pause')); }; };
  const on = (v, s) => new Promise((go) => { v.addEventListener('seeked', go, { once: true }); setTimeout(go, 400); v.currentTime = v.currentTime + s; });
  window.__hold = () => { films(); held = true; now = real(); for (const a of document.getAnimations()) a.pause(); };
  window.__step = async (ms) => { now += ms; await Promise.all([...plays].map((v) => on(v, ms / 1000))); const all = calls; calls = new Map(); for (const f of all.values()) f(now); for (const a of document.getAnimations()) { if (a.playState !== 'paused') a.pause(); a.currentTime = (a.currentTime ?? 0) + ms; } };
  window.__hand = (x, y, down) => { let m = document.getElementById('__hand'); if (!m) { m = document.createElement('div'); m.id = '__hand'; m.style.cssText = 'position:fixed;z-index:9999;left:0;top:0;pointer-events:none'; m.innerHTML = '<svg width="18" height="24" viewBox="0 0 18 24"><path d="M2 1v18l4.6-4.2 3 7 3.2-1.4-3-6.8H16z" fill="white" stroke="black" stroke-width="1.2" stroke-linejoin="round"/></svg>'; m.popover = 'manual'; m.style.cssText += ';margin:0;padding:0;border:0;background:none;overflow:visible'; document.body.append(m); } else m.hidePopover(); /* over all that lifts off the page */ m.showPopover(); m.style.transform = 'translate(' + (x - 2) + 'px,' + (y - 1) + 'px)'; };
})()`;

const tab = await browser(join(tmpdir(), `greenlight-hand-${process.pid}`));
try {
  await tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
  await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: `${CLOCK};${flag('with') ? readFileSync(flag('with'), 'utf8') : ''}` });
  await tab.send('Page.navigate', { url });
  await pause(5000);
  const film = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  let [x, y, down, filmed] = [x0 + w * .5, y0 + h * .9, false, false];
  const mouse = (type: string) => tab.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !down ? 'none' : 'left', buttons: down ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
  const picture = async () => {
    if (!filmed) { filmed = true; await tab.run('__hold()'); }
    await tab.run(`__hand(${x}, ${y}); __step(${1000 / fps})`);
    const { data } = await tab.send('Page.captureScreenshot', { format: 'png', clip: { x: x0, y: y0, width: w, height: h, scale: 1 } });
    if (!film.stdin.write(Buffer.from(data, 'base64'))) await new Promise((go) => film.stdin.once('drain', go));
  };
  for (const step of steps) {
    const [what, rest] = [step.split(' ')[0], step.slice(step.indexOf(' ') + 1)];
    if (what === 'set') { await tab.run(rest); await pause(700); }
    if (what === 'run') await tab.run(rest);
    if (what === 'wait') for (let t = 0; t < +rest; t += 1000 / fps) await picture();
    if (what === 'down') { down = true; await mouse('mousePressed'); await picture(); }
    if (what === 'up') { down = false; await mouse('mouseReleased'); await picture(); }
    if (what === 'to') {
      const [, sel, ms] = /^(.*) (\d+)$/.exec(rest)!;
      const at = await tab.run(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width * .5, r.y + r.height * .62]; })()`);
      if (!at) throw new Error(`not found: ${sel}`);
      const [ax, ay, many] = [x, y, Math.round(+ms * fps / 1000)];
      for (let i = 1; i <= many; i++) { const u = i / many, s = u * u * u * (10 - 15 * u + 6 * u * u); x = ax + (at[0] - ax) * s; y = ay + (at[1] - ay) * s; await mouse('mouseMoved'); await picture(); }
    }
  }
  film.stdin.end();
  await new Promise((go) => film.on('close', go));
  if (tab.errors.length) console.log([...new Set(tab.errors)].join('\n').slice(0, 1500));
} finally { await tab.close(); }
