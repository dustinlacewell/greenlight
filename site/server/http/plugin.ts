/** `pnpm dev`: the same file server inside Vite. It answers this machine only. */
import type { Plugin } from 'vite';
import { openProduction } from '../production.ts';
import { context, handle } from './app.ts';
import { withProduction } from './page.ts';

export function productionFiles(port: number): Plugin {
  return {
    name: 'production-files',
    apply: 'serve',
    transformIndexHtml: (html) => withProduction(html),
    configureServer(server) {
      if (process.env.VITEST) return;
      const ctx = context(openProduction().root);
      const stop = ctx.live.start();
      ctx.director.begin(`http://localhost:${port}`);
      server.httpServer?.on('close', () => { stop(); ctx.answers.stop(); ctx.director.end(); });
      server.middlewares.use((req, res, next) => {
        void handle(req, res, ctx, { port }).then((done) => { if (!done) next(); }, next);
      });
    },
  };
}
