/** A thread of its own: every file that is shared is read for names, and that can take a while. It is begun by look.ts. */
import { parentPort, workerData } from 'node:worker_threads';
import { ourShelf } from '../../../core/peers/shelf.ts';
import { openProduction, type Places } from '../../../core/production.ts';

const { root, share, ...places } = workerData as { root: string; share: string[] } & Places;
const p = openProduction(root, places);
parentPort!.postMessage(ourShelf({ ...p, settings: { ...p.settings, share } }));
