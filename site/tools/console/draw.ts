/**
 * Draws the pictures the console of the site is made of, on the processor:
 *   node tools/console/draw.ts [--looks=<n>] [--hands=<n>] [--to=<folder>] [--png] [<sheet> ...]
 * --looks: how often each dot is looked at (196). --hands: how many threads (6). Without a name, all sheets are drawn.
 * They are written into src/console/made as WebP without loss (the fine skin is lost first), by the installed Chrome (tools/screen/browser.ts); --png leaves that out.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import { browser } from '../screen/browser.ts';
import { lens } from './lens.ts';
import { png } from './png.ts';
import { smaller } from './smaller.ts';
import { GROUND, LAMPS, SHEETS, type Light, type Take } from './sheets.ts';
import { takeOf, type Order } from './worker.ts';

const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const LOOKS = Number(flag('looks')) || 196;
const HANDS = Number(flag('hands')) || 6;
/** dots for each px of the page: a phone has three */
const DOTS = 3;
const TO = resolve(flag('to') ?? join(import.meta.dirname, '..', '..', 'src', 'console', 'made'));
const K = LAMPS.length + 1;

interface Drawn { wide: number; high: number; dots: Float64Array }
const orderOf = (sheet: number, take: number): Omit<Order, 'row'> => ({ sheet, take, dots: DOTS, looks: LOOKS });
const nameOf = (t: Take) => JSON.stringify([t.scene, t.seen, t.skin, t.window]);

async function drawAll(jobs: Omit<Order, 'row'>[]): Promise<Map<string, Drawn>> {
  const done = new Map<string, Drawn>();
  const rows: Order[] = [];
  for (const j of jobs) {
    const t = takeOf(j);
    if (done.has(nameOf(t))) continue;
    const [wide, high] = [Math.round(t.window[2] * DOTS), Math.round(t.window[3] * DOTS)];
    done.set(nameOf(t), { wide, high, dots: new Float64Array(wide * high * K) });
    for (let row = 0; row < high; row++) rows.push({ ...j, row });
  }
  let left = rows.length;
  await new Promise<void>((end, bad) => {
    const hands = Array.from({ length: HANDS }, () => new Worker(new URL('./worker.ts', import.meta.url), { workerData: { draws: true } }));
    for (const hand of hands) {
      const next = () => { const o = rows.pop(); if (o) hand.postMessage(o); };
      hand.on('error', bad);
      hand.on('message', ({ o, r }: { o: Order; r: Float64Array }) => {
        const into = done.get(nameOf(takeOf(o)))!;
        into.dots.set(r, o.row * into.wide * K);
        if (--left) next(); else { for (const h of hands) void h.terminate(); end(); }
      });
      next();
    }
  });
  return done;
}

async function webp(files: { name: string; data: Buffer }[]): Promise<{ name: string; data: Buffer }[]> {
  const tab = await browser(join(tmpdir(), 'greenlight-console'));
  try {
    const out = [];
    for (const { name, data } of files) {
      const url = await tab.run(`(async () => { const i = new Image(); i.src = 'data:image/png;base64,${data.toString('base64')}'; await i.decode();
        const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0);
        return c.toDataURL('image/webp', 1); })()`);
      out.push({ name: name.replace('.png', '.webp'), data: Buffer.from(url.slice(url.indexOf(',') + 1), 'base64') });
    }
    return out;
  } finally { await tab.close(); }
}

const wanted = args.filter((a) => !a.startsWith('--'));
const chosen = SHEETS.map((s, i) => ({ s, i })).filter(({ s }) => !wanted.length || wanted.includes(s.name));
const begun = Date.now();
const all = await drawAll([orderOf(-1, 0), ...chosen.flatMap(({ s, i }) => s.takes.map((_, t) => orderOf(i, t)))]);
const plain = all.get(nameOf(takeOf({ sheet: -1, take: 0 })))!;
const bareDots = plain.dots.length / K;
const mean = LAMPS.map((_, l) => { let sum = 0; for (let d = 0; d < bareDots; d++) sum += plain.dots[d * K + l]; return sum / bareDots; });
/** the light on the bare desk becomes the ground colour of the page */
const strength = GROUND / (mean[0] + mean[1]);
const bare = mean.map((v) => v * strength);

const files = chosen.map(({ s, i }) => {
  const takes = s.takes.map((_, t) => all.get(nameOf(takeOf({ sheet: i, take: t })))!);
  const { wide, high } = takes[0];
  const out = new Uint8Array(wide * high * 4);
  for (let d = 0; d < wide * high; d++) {
    const lights: Light[] = takes.map((t) => t.dots.subarray(d * K, d * K + K - 1).map((v) => v * strength));
    const [grey, share] = s.dot(lights, takes.map((t) => t.dots[d * K + K - 1]), bare);
    for (let c = 0; c < 3; c++) out[d * 4 + c] = Math.round(grey * 255 * (s.tint?.[c] ?? 1));
    out[d * 4 + 3] = Math.round(Math.min(1, Math.max(0, share)) * 255);
  }
  return { name: `${s.name}.png`, data: png(wide, high, out) };
});
if (!wanted.length || wanted.includes('lens')) {
  const { wide, high, share } = lens(DOTS, LOOKS);
  files.push({ name: 'lens.png', data: png(wide, high, Uint8Array.from({ length: wide * high * 4 }, (_, i) => (i % 4 === 3 ? Math.round(share[i >> 2] * 255) : 255))) });
}
mkdirSync(TO, { recursive: true });
const written = args.includes('--png') ? files : await webp(files);
for (const { name, data } of written) { writeFileSync(join(TO, name), data); console.log(name, data.length); }
console.log(`${written.reduce((a, f) => a + f.data.length, 0)} bytes in all, ${Math.round((Date.now() - begun) / 1000)} s`);
if (!args.includes('--png')) console.log(`${await smaller(TO)} bytes of smaller ones`);
