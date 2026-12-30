/** A page's line to the server: it goes with the page, and comes back when the page is seen again. */
import { afterEach, expect, it, vi } from 'vitest';
import { standingLine } from '../src/ui/standingLine.ts';

const page = () => {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = new EventTarget();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
  vi.stubGlobal('removeEventListener', win.removeEventListener.bind(win));
  return { see: (seen: boolean) => { doc.hidden = !seen; doc.dispatchEvent(new Event('visibilitychange')); },
    leave: () => win.dispatchEvent(new Event('pagehide')), back: () => win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true })) };
};
const line = (hiddenToo?: boolean) => { let open = 0; const off = standingLine(() => { open++; }, () => { open--; }, hiddenToo); return { open: () => open, off }; };
afterEach(() => vi.unstubAllGlobals());

it('stands only while the page is seen', () => {
  const [p, l] = [page(), line()];
  expect(l.open()).toBe(1);
  p.see(false); expect(l.open()).toBe(0);
  p.see(true); p.see(true); expect(l.open()).toBe(1);
  l.off(); p.see(true); expect(l.open()).toBe(0);
});
it('stays behind another tab where it is asked to, and still goes with the page', () => {
  const [p, l] = [page(), line(true)];
  p.see(false); expect(l.open()).toBe(1);
  p.leave(); expect(l.open()).toBe(0);
  p.back(); expect(l.open()).toBe(1);
});
