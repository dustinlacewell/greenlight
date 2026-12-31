import { expect, it } from 'vitest';
import { calls } from '../tools/screen/browser.ts';

it('forgets a call to the browser with its answer', async () => {
  const sent: { id: number }[] = [];
  const { send, answered, open } = calls((text) => sent.push(JSON.parse(text)));
  const [first, second] = [send('Page.captureScreenshot'), send('Runtime.evaluate')];
  expect(open()).toBe(2);
  answered(sent[1].id, 'two');
  answered(sent[0].id, 'one');
  expect([await first, await second]).toEqual(['one', 'two']);
  expect(open()).toBe(0);
});
