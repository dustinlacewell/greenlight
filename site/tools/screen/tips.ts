/** Tries the tips in a real browser: each way one comes and goes. `node tools/screen/tips.ts [ADDRESS] [PROFILE]`, beside a running site. */
import { browser, pause } from './browser.ts';
const t = await browser(process.argv[3] ?? 'cache/tips-profile');
const M = (x: number, y: number) => t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
const K = async (key: string, vk: number) => { for (const type of ['keyDown', 'keyUp']) await t.send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: vk }); };
const open = () => t.run(`document.querySelector('#the-tip:popover-open')?.innerText ?? '-'`);
const say = async (n: string, want: boolean) => { const o = await open(); const ok = (o !== '-') === want; if (!ok) process.exitCode = 1; console.log(ok ? 'ok ' : 'BAD', n, '|', o); };
const mid = (i: number) => t.run(`(()=>{const r=document.querySelectorAll('.place-link')[${i}].getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
try {
  await t.send('Page.enable'); await t.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await t.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await t.send('Page.navigate', { url: (process.argv[2] ?? 'http://127.0.0.1:8792') + '/cooking' }); await pause(3000);
  const [x, y] = await mid(1); const [x2] = await mid(2);
  await M(700, 500); await M(x, y); await pause(900); await say('pointer rests', true);
  await M(x2, y); await pause(100); await say('next comes at once', true);
  await M(700, 500); await pause(300); await say('pointer left', false);
  await M(x, y); await pause(900); await t.run(`document.querySelectorAll('.place-link')[1].style.display='none'`); await pause(500); await say('thing hidden under it', false);
  await t.run(`document.querySelectorAll('.place-link')[1].style.display=''`); await pause(1200); await say('page moves back under a still pointer', false);
  await M(700, 500); await pause(500);
  await K('Tab', 9); await pause(150); await K('Tab', 9); await pause(150); await say('walked there by Tab', true);
  await t.run(`document.activeElement.blur()`); await pause(100); await t.run(`document.querySelectorAll('.place-link')[3].focus()`); await pause(300); await say('focus given by the page', false);
} finally { await t.close(); }
