/**
 * `pnpm dev`: the same file server inside Vite, for work on the site. It answers this machine only, and shows each change
 * as it is saved. It may stand beside the site that lasts, on the same production: that one leads.
 */
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { keepRooms } from '../deliver/start.ts';
import { openProduction, SettingsRefused } from '../production.ts';
import { anotherRuns } from '../running.ts';
import { whereProduction } from '../../../core/production.ts';
import { context, handle } from './app.ts';
import { withProduction, withRefusal } from './page.ts';
import { handleRefused } from './refused.ts';

export function productionFiles(port: number): Plugin {
  let refused = '';
  return {
    name: 'production-files',
    apply: 'serve',
    transformIndexHtml: (html) => (refused ? withRefusal(html, refused) : withProduction(html)),
    configureServer(server) {
      if (process.env.VITEST) return;
      let root: string, readonly: boolean;
      try { ({ root, readonly } = openProduction()); } catch (e) {
        if (!(e instanceof SettingsRefused)) throw e;
        const why = refused = e.message;
        console.error(why);
        const file = whereProduction().config;
        server.watcher.add(file);
        server.watcher.on('change', (changed) => { if (resolve(changed) === file) void server.restart(); });
        server.middlewares.use((req, res, next) => {
          void handleRefused(req, res, why, { port }).then((done) => { if (!done) next(); }, next);
        });
        return;
      }
      const ctx = context(root, undefined, () => !anotherRuns(root));
      const stop = ctx.live.start();
      ctx.director.begin();
      const leaveRooms = readonly ? () => {} : keepRooms(root, () => !anotherRuns(root));
      server.httpServer?.on('close', () => { stop(); leaveRooms(); ctx.answers.stop(); ctx.director.end(); });
      // The threads read code Vite does not know of: any change on the server's side starts it anew, and the page comes again.
      server.watcher.add(join(import.meta.dirname, '../../../core'));
      server.watcher.on('change', (file) => { if (/[\\/](site[\\/](server|shared)|core)[\\/]/.test(file)) void server.restart(); });
      server.middlewares.use((req, res, next) => {
        void handle(req, res, ctx, { port }).then((done) => { if (!done) next(); }, next);
      });
    },
  };
}
