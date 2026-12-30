/** The list of models as the site keeps it: asked for once a day, and shown from this disk meanwhile. */
import { readFileSync } from 'node:fs';
import type { Models } from '../../shared/models.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import type { Asked } from './ask-models.ts';
import { gridIn } from './grid.ts';
import { ownFile } from '../base/own-file.ts';
import { DIR } from '../../shared/folders.ts';

const FRESH = 24 * 3600_000;
/** After no answer it is not asked again at once. */
const AGAIN = 60_000;
type Grid = Pick<Models, 'models' | 'efforts'>;
/** `of`: what the answer hangs on; with another one it is asked for anew. */
interface KeptGrid extends Grid { at: number; of: string }

export interface Lister {
  root: string;
  ask(window: number | undefined): Promise<Asked>;
  window(): number | undefined;
  /** the account in use: another plan can have other models */
  account?(): string;
  now?: () => number;
}
export function modelList({ root, ask, window, account = () => '', now = Date.now }: Lister) {
  const path = ownFile(root, DIR.cache, 'models.json');
  let known: KeptGrid | undefined;
  let going: { of: string; done: Promise<void> } | undefined;
  let failed = -Infinity;
  try { const kept = JSON.parse(readFileSync(path, 'utf8')) as KeptGrid; if (Array.isArray(kept.models) && Array.isArray(kept.efforts)) known = kept; } catch { /* never asked */ }

  async function look(of: string): Promise<void> {
    try {
      const { told, holds } = await ask(window());
      known = { at: now(), of, ...gridIn(told, holds) };
      writeWhole(path, `${JSON.stringify(known)}\n`);
    } catch (e) { failed = now(); console.error('the list of models:', (e as Error).message); }
  }
  /** Waits only where nothing is known, or what is known was measured for something else. */
  return async (): Promise<Grid> => {
    const of = `${account()} ${window() ?? ''}`.trim();
    const right = known?.of === of;
    if ((!right || now() - known!.at >= FRESH) && now() - failed >= AGAIN) {
      if (going?.of !== of) { const mine = { of, done: look(of).finally(() => { if (going === mine) going = undefined; }) }; going = mine; }
      if (!right) await going.done;
    }
    return { models: known?.models ?? [], efforts: known?.efforts ?? [] };
  };
}
