/**
 * Nothing in the dock may ever move. Opens the talk of a running site with an invented director (made-up.js), brings it into
 * every state, and compares the box of every control to a hundredth of a pixel with the one at rest. The panel of who is
 * at work is looked at too: its rows on one grid, and nothing wider than it.
 *   node tools/console/still.ts [url, by itself http://127.0.0.1:8792/director]
 */
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browser, pause } from '../screen/browser.ts';

const url = process.argv[2] ?? 'http://127.0.0.1:8792/director';
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error('only a page of this machine');
const SIZES = [[1600, 950], [1280, 800], [390, 844]];
const MAKERS = [0, 1, 6];
const LINES = { empty: '', 'one line': 'One line', 'six lines': 'one\ntwo\nthree\nfour\nfive\nsix' };

const boxes = `JSON.stringify(Object.fromEntries([...document.querySelectorAll('.dt-housing, .dt-housing :is(button, textarea, .bar, .dt-gauge > span, .dt-well, .act svg)')].map((el, i) => {
  const r = el.getBoundingClientRect(); return [i + ' ' + (el.getAttribute('aria-label') && !el.matches('.dt-work-key, .dt-pair-key') ? el.getAttribute('aria-label') : el.getAttribute('class') ?? el.textContent).replace(/ ?(pace-|is-)\\w+/g, ''), [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 100) / 100).join(' ')];
})))`;
const write = (words: string) => `(() => { const box = document.querySelector('.dt-well textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, ${JSON.stringify(words)}); box.dispatchEvent(new Event('input', { bubbles: true })); })()`;
/** what is wrong with the panel, in words; empty: nothing */
const panel = `(() => {
  const wrong = [], slab = document.querySelector('.dt-work-slab'), roll = slab.querySelector('.roll'), lines = [...slab.querySelectorAll('.dt-work-line')];
  const at = (el) => el.getBoundingClientRect();
  if (roll.scrollWidth > roll.clientWidth || slab.scrollWidth > slab.clientWidth) wrong.push('it scrolls sideways');
  if (!lines.length) wrong.push('it has no rows');
  const one = (what, of) => { if (new Set(lines.map(of)).size > 1) wrong.push(what + ' are not on one line'); };
  one('the signs', (l) => at(l.querySelector('.dt-work-sign')).x); one('the names', (l) => at(l.querySelector('b')).x); one('the times', (l) => Math.round(at(l.querySelector('time')).right)); one('the heights', (l) => at(l).height);
  lines.forEach((l, i) => {
    const name = at(l.querySelector('.dt-work-open > span')), time = at(l.querySelector('time'));
    if (name.right > time.left) wrong.push('row ' + i + ': the name runs into the time');
    if (at(l).right > at(slab).right) wrong.push('row ' + i + ': wider than the panel');
    const next = lines[i + 1]; if (next && at(next).top < at(l).bottom) wrong.push('row ' + i + ' lies over the next');
  });
  return wrong.join('; ');
})()`;

const tab = await browser(join(tmpdir(), `greenlight-still-${process.pid}`), undefined, true);
let [looked, moved] = [0, 0];
const complain = (words: string) => { moved++; console.log(words); };
try {
  await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(join(import.meta.dirname, 'made-up.js'), 'utf8') });
  for (const [width, height] of SIZES) {
    const phone = width < 800;
    await tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: phone });
    await tab.send('Emulation.setTouchEmulationEnabled', { enabled: phone });
    await tab.send('Page.navigate', { url });
    for (let i = 0; i < 100 && !(await tab.run(`!!document.querySelector('.dt-pair-key b') && document.querySelectorAll('.dt-gauge').length === 3`)); i++) await pause(150);
    await pause(800);
    await tab.run(`window.tell({ makers: 0, working: false })`);
    await tab.run(write(''));
    await pause(400);
    const rest = JSON.parse(await tab.run(boxes)) as Record<string, string>;
    if (Object.keys(rest).length < 12) throw new Error(`the dock was not found at ${width}`);
    for (const makers of MAKERS) for (const working of [false, true]) for (const [name, words] of Object.entries(LINES)) {
      await tab.run(`window.tell({ makers: ${makers}, working: ${working} })`);
      await tab.run(write(words));
      await pause(120);
      looked++;
      const now = JSON.parse(await tab.run(boxes)) as Record<string, string>;
      for (const key of new Set([...Object.keys(rest), ...Object.keys(now)])) if (rest[key] !== now[key]) complain(`${width}, ${makers} makers, ${working ? 'thinking' : 'at rest'}, ${name}: ${key} from ${rest[key]} to ${now[key]}`);
    }
    await tab.run(write(''));
    for (const long of [false, true]) {
      await tab.run(`window.tell({ makers: 6, working: true, long: ${long} })`);
      await tab.run(`document.querySelector('.dt-work-slab').matches(':popover-open') || document.querySelector('.dt-work-key').click()`);
      await pause(long ? 4600 : 700);
      looked++;
      const wrong = await tab.run(panel);
      if (wrong) complain(`${width}, the panel with ${long ? 'names of 120 signs' : 'six makers'}: ${wrong}`);
    }
  }
  const errors = tab.errors.filter((e) => !e.includes('favicon'));
  if (errors.length) complain(`errors of the page: ${errors.join(' | ')}`);
} finally { await tab.close(); }
console.log(`${looked} states looked at, ${moved ? `${moved} things wrong` : 'nothing moved'}`);
process.exitCode = moved ? 1 : 0;
