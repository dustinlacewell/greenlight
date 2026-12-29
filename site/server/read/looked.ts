/** The folders the crew puts its pictures, films and sounds into, looked over once for everybody who asks. */
import { DIR } from '../../shared/folders.ts';
import type { Shot } from '../../shared/effort.ts';
import { dailiesBeside, olderBeside } from './beside.ts';
import { inWork, lookable } from '../model/effort-media.ts';
import { eye, type Eye } from './right-now-disk.ts';

const eyes = new Map<string, Eye>();

export interface Looked { folders: string[]; /** newest first, without what lies in a maker's working folder */ files: Shot[]; /** those too */ all: Shot[]; holds: (folder: string, name: string) => boolean }

export async function looked(root: string): Promise<Looked> {
  const look = eyes.get(root) ?? eye(root, [DIR.areas, DIR.output, ...olderBeside(), ...dailiesBeside()]);
  eyes.set(root, look);
  const folders = await look.look();
  await look.recent();
  const all = lookable(folders.map((folder) => ({ folder, files: look.files(folder) })));
  return { folders, files: all.filter((f) => !inWork(f.path)), all, holds: (folder, name) => look.files(folder).some((f) => f.name === name) };
}
