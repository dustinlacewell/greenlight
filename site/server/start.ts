/** `pnpm start`: the built page and the file server for one production, on this machine alone unless a password or a login is set. */
import { constants, setPriority } from 'node:os';
import { context, serve } from './http/app.ts';
import { doorOf } from './http/guard.ts';
import { openProduction } from './production.ts';

// The crew's renders fill the processor all day: who sends a picture a person waits for goes before them.
try { setPriority(constants.priority.PRIORITY_ABOVE_NORMAL); } catch { /* not allowed here */ }

try {
  const { root, name, port, readonly } = openProduction();
  const door = doorOf(process.env, port);
  const ctx = context(root);
  ctx.live.start();
  serve(ctx, door).listen(port, door.host, () => {
    const open = door.password ? ' (with the password)' : door.outside ? ` and https://${door.outside.host} with a login` : ' (this machine only)';
    console.log(`Greenlight, ${name}: http://${door.host}:${port}${open}${readonly ? ', reading only' : ''}`);
  });
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
