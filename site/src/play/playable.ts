/** What can play inside the page where they are: the file at home, YouTube's player outside. */
import type { Index } from '../film-index.ts';
import { reelOf, type Reel } from '../film/reel.ts';
import { showingNow } from '../shot/away.ts';
import { playsHere } from '../shot/showing.ts';

export const reelHere = (index: Index): Reel => reelOf(index.scenes, (m) => playsHere(showingNow(m)));
