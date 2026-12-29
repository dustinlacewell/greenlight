/**
 * `pnpm dev`: the same file server inside Vite, for work on the site. It answers this machine only, and shows each change
 * as it is saved. It may stand beside the site that lasts, on the same production: that one leads.
 */
import type { Plugin } from 'vite';
import { openProduction } from '../production.ts';
import { anotherRuns } from '../running.ts';
import { context, handle } from './app.ts';
import { withProduction } from './page.ts';

export function productionFiles(port: number): Plugin {
  return {
    name: 'production-files',
    apply: 'serve',
    transformIndexHtml: (html) => withProduction(html),
    configureServer(server) {
      if (process.env.VITEST) return;
      const { root } = openProduction();
      const ctx = context(root, undefined, () => !anotherRuns(root));
      const stop = ctx.live.start();
      ctx.director.begin();
      server.httpServer?.on('close', () => { stop(); ctx.answers.stop(); ctx.director.end(); });
      // The threads read code Vite does not know of: any change on the server's side starts it anew, and the page comes again.
      server.watcher.on('change', (file) => { if (/[\\/]site[\\/](server|shared)[\\/]/.test(file)) void server.restart(); });
      server.middlewares.use((req, res, next) => {
        void handle(req, res, ctx, { port }).then((done) => { if (!done) next(); }, next);
      });
    },
  };
}
