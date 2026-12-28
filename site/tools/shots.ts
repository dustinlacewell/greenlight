/**
 * Pictures of the site: its server on a port of its own, and a headless Chrome.
 *   node tools/shots.ts <out-dir> <WxH> <name=/address> ...
 * The production is found as `pnpm start` finds it. GREENLIGHT_DIST names another build. Steps before a picture: tools/screen/shots.ts.
 */
import { join } from 'node:path';
import { context, serve } from '../server/http/app.ts';
import { openProduction } from '../server/production.ts';
import { takePictures } from './screen/shots.ts';

process.env['GREENLIGHT_PORT'] ??= '8799';
const { root, port } = openProduction();
const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const [out, size, ...pages] = args.filter((a) => !a.startsWith('--'));
if (!out || !size || !pages.length) throw new Error('node tools/shots.ts <out-dir> <WxH> <name=/address> ...');

const ctx = context(root);
const stop = ctx.live.start();
const server = serve(ctx, { port }, process.env['GREENLIGHT_DIST'] ?? join(import.meta.dirname, '..', 'dist'));
await new Promise<void>((r) => server.listen(port, '127.0.0.1', r));
try {
  await takePictures({ out, size, pages: pages.map((p) => p.replace('=/', `=http://127.0.0.1:${port}/`)), wait: '#root > *', scale: Number(flag('scale')) || undefined, profile: flag('profile') });
} finally {
  stop();
  server.close();
  server.closeAllConnections();
}
process.exit(0);
