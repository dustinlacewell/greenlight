/** `pnpm start`: the built page and the file server for one production, on this machine alone unless a password or a login is set. */
import { constants, setPriority } from 'node:os';
import { keepAsking } from './allowance/watch.ts';
import { context, serve } from './http/app.ts';
import { doorOf } from './http/guard.ts';
import { serveRefused } from './http/refused.ts';
import { keepRooms } from './deliver/start.ts';
import { openProduction, SettingsRefused, settingsNow } from './production.ts';
import { itRuns } from './running.ts';

// The crew's renders fill the processor all day: who sends a picture a person waits for goes before them.
try { setPriority(constants.priority.PRIORITY_ABOVE_NORMAL); } catch { /* not allowed here */ }

/** The pages say why; once the file is changed, the site begins anew. */
function sayWhy(refused: SettingsRefused): void {
  const [door, before] = [doorOf(process.env, refused.port), settingsNow()];
  const server = serveRefused(refused.message, door).listen(door.port, door.host, () => console.error(`${refused.message}\nThe page says so at http://${door.host}:${door.port}`));
  const watch = setInterval(() => {
    if (settingsNow() === before) return;
    clearInterval(watch);
    server.close(begin);
    server.closeAllConnections();
  }, 2000);
}

function begin(): void {
  try {
    const { root, name, port, readonly } = openProduction();
    const door = doorOf(process.env, port);
    const ctx = context(root);
    ctx.live.start();
    // The director runs in a program of its own and goes on without the site.
    for (const end of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) process.on(end, () => { ctx.director.end(); process.exit(0); });
    serve(ctx, door).listen(port, door.host, () => {
      ctx.director.begin();
      if (!readonly) {
        itRuns(root, port);
        keepRooms(root);
        keepAsking({ works: ctx.director.works, ask: ctx.allowance });
      }
      const open = door.password ? ' (with the password)' : door.outside ? ` and https://${door.outside.host} with a login` : ' (this machine only)';
      console.log(`Greenlight, ${name}: http://${door.host}:${port}${open}${readonly ? ', reading only' : ''}`);
    });
  } catch (e) {
    if (e instanceof SettingsRefused) return sayWhy(e);
    console.error((e as Error).message);
    process.exitCode = 1;
  }
}

begin();
