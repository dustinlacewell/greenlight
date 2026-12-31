/** One job, from the command that sends it to its exit code. The command only reads along: the job, and its place in the line, outlive it. */
import { spawn } from 'node:child_process';
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { Refused } from '../core/refused.ts';
import { JobFolder, type Task } from './job.ts';
import { clock, needed, pause } from './line.ts';
import { answers } from './system.ts';

export interface Told { out(bytes: Uint8Array): Promise<void>; err(bytes: Uint8Array): Promise<void>; say(words: string): void }

const A_KEEPER_COMES = 120_000, A_LAST_WORD = 3000, LOOK = 100;

export async function sendJob(task: Task, told: Told): Promise<number> {
  const files = JobFolder.lay(task), reader = await follow(files, told);
  spawn(process.execPath, [join(import.meta.dirname, 'keeper.ts'), files.folder, 'apart'], { cwd: files.folder, stdio: 'ignore', windowsHide: true, detached: process.platform !== 'win32' }).on('error', () => {}).unref();
  const stop = stoppedByHand(() => {
    if (!files.take()) return told.say(`The job goes on until it ends by itself (process ${files.keeper}); the line stays shut until then.`);
    if (files.keeper) process.kill(files.keeper); // it only waits, and now it can start nothing any more
    process.exit(130);
  });
  try {
    await itsEnd(files);
    await reader.toTheEnd();
    if (files.code === undefined) told.say('The job has ended without a word: its program was ended from outside.');
    return files.code ?? 1;
  } finally { stop(); reader.stop(); files.remove(); }
}

/** It has written its code, or its keeper is gone without one. */
async function itsEnd(files: JobFolder): Promise<void> {
  const since = clock();
  for (let goneSince = 0, keeper = 0; files.code === undefined; await pause(LOOK)) {
    keeper ||= files.keeper;
    if (!keeper && clock() - since > A_KEEPER_COMES) { files.take(); throw new Refused('The job could not be started.'); }
    if (!keeper || answers(keeper)) goneSince = 0;
    else if (clock() - (goneSince ||= clock()) > A_LAST_WORD) return;
  }
}

// ---- what the job writes, told as it comes
async function follow(files: JobFolder, told: Told) {
  const streams = await Promise.all(([[files.out, told.out], [files.err, told.err]] as const).map(async ([path, tell]) => ({ file: await needed(path, () => openSync(path, 'r')), tell, at: 0 })));
  const part = Buffer.alloc(1 << 16);
  let isOver = false;
  const once = async (): Promise<void> => {
    for (const s of streams) {
      for (let n = readSync(s.file, part, 0, part.length, s.at); n > 0; n = readSync(s.file, part, 0, part.length, s.at)) {
        s.at += n;
        await s.tell(Uint8Array.prototype.slice.call(part, 0, n));
      }
    }
  };
  const all = (async () => { while (!isOver) { await once(); await pause(LOOK); } await once(); })().finally(() => { for (const { file } of streams) closeSync(file); });
  all.catch(() => {}); // whoever waits for the end hears of it
  return { async toTheEnd() { isOver = true; await all; }, stop() { isOver = true; } };
}

/** While we wait, somebody who types Ctrl-C hears what that does. Afterwards whoever listened before listens again. */
function stoppedByHand(act: () => void): () => void {
  const before = process.listeners('SIGINT');
  process.removeAllListeners('SIGINT').on('SIGINT', act);
  return () => { process.off('SIGINT', act); for (const one of before) process.on('SIGINT', one as () => void); };
}
