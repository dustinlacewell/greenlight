/**
 * Takes one talk along to the folder of another account, so that it can go on there: its own file, and the folder of the
 * same name with what its makers said and what its long steps brought. It is copied, and nothing else in either folder is touched.
 */
import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, readdir, rename, rm, stat, statfs } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';

const SESSION = /^[0-9a-f-]{36}$/i;
/** Free beyond what is copied, in bytes. */
const ROOM = 500_000_000;
const seen = (path: string) => stat(path).catch(() => undefined);

/** Claude Code names a folder for each place it worked in; the talk lies in one of them. */
async function projectOf(id: string, home: string): Promise<string | undefined> {
  for (const name of await readdir(join(home, 'projects')).catch(() => [] as string[])) if ((await seen(join(home, 'projects', name, `${id}.jsonl`)))?.isFile()) return name;
  return undefined;
}
async function filesOf(folder: string): Promise<string[]> {
  const all = await readdir(folder, { withFileTypes: true, recursive: true }).catch(() => []);
  return all.filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
}
/** The old one stays whole until the new one is. */
async function put(from: string, to: string): Promise<void> {
  await mkdir(dirname(to), { recursive: true });
  const half = `${to}.${randomBytes(4).toString('hex')}.half`;
  try { await copyFile(from, half); await rename(half, to); } catch (e) { await rm(half, { force: true }); throw e; }
}

export async function carrySession(id: string, from: string, to: string): Promise<void> {
  if (!SESSION.test(id)) throw new Error('that is not the name of a talk');
  const project = await projectOf(id, from);
  if (!project) throw new Error('the talk was not found in the folder of the account in use');
  const top = join(from, 'projects', project);
  const there = join(to, 'projects', project);
  const talk = join(top, `${id}.jsonl`);
  // What was taken along before and has not changed is there already.
  const due: { file: string; size: number }[] = [];
  for (const file of [...await filesOf(join(top, id)), talk]) {
    const [mine, theirs] = [await stat(file), await seen(join(there, relative(top, file)))];
    if (file === talk || !theirs || theirs.size !== mine.size || theirs.mtimeMs < mine.mtimeMs) due.push({ file, size: mine.size });
  }
  await mkdir(there, { recursive: true });
  const { bavail, bsize } = await statfs(there);
  if (due.reduce((sum, { size }) => sum + size, ROOM) > bavail * bsize) throw new Error('there is not enough room on the disk to take the talk along');
  // The talk itself comes last: where it lies, all that belongs to it lies too.
  for (const { file } of due) await put(file, join(there, relative(top, file)));
}
