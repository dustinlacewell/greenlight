/**
 * The same sheets for screens with fewer dots: a rim of a third of a px, shrunk by the browser itself, is bright in one
 * piece of a cut sheet and gone in the next.
 *   node tools/console/smaller.ts        (draw.ts does it too, at its end)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { browser } from '../screen/browser.ts';
import { mean } from './mean.ts';

/** how many dots of the full sheet become one, and what the smaller sheet is called */
const TO = [{ of: 2, name: '-half' }, { of: 3, name: '-third' }];
const CUT = /^(key|pale|well|cast|slot)[a-z-]*(?<!-half|-third)\.webp$/;

export async function smaller(made: string): Promise<number> {
  const tab = await browser(join(tmpdir(), `greenlight-smaller-${process.pid}`));
  let bytes = 0;
  try {
    for (const file of readdirSync(made).filter((f) => CUT.test(f))) for (const { of, name } of TO) {
      const url: string = await tab.run(`(async () => { const mean = ${mean.toString()};
        const i = new Image(); i.src = 'data:image/webp;base64,${readFileSync(join(made, file)).toString('base64')}'; await i.decode();
        const c = document.createElement('canvas'), [w, h] = [i.naturalWidth, i.naturalHeight]; c.width = w; c.height = h;
        const g = c.getContext('2d'); g.drawImage(i, 0, 0); const small = mean(g.getImageData(0, 0, w, h).data, w, ${of});
        c.width = w / ${of}; c.height = h / ${of}; g.putImageData(new ImageData(small, w / ${of}), 0, 0); return c.toDataURL('image/webp', 1); })()`);
      const data = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
      writeFileSync(join(made, file.replace('.webp', `${name}.webp`)), data);
      bytes += data.length;
    }
  } finally { await tab.close(); }
  return bytes;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) console.log(await smaller(join(import.meta.dirname, '..', '..', 'src', 'console', 'made')), 'bytes');
