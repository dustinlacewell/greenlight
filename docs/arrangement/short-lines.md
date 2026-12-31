# Short lines

Where the site cuts long words off, a small model may write one short line instead. The reader sees it; nobody else is handed it. The words stay one press away. The setting is in Settings, "Summaries": Haiku (default), a bigger model, or Off.

- `site/shared/short.ts`: what goes over the wire, the longest line of each kind, and when words are long enough to ask.
- `site/server/model/short.ts`, pure: who spoke, what is asked, how the answer is read, what is kept.
- `site/server/short/`: `desk.ts` (one call at a time, batches, limits; the call, the clock and the disk are handed in), `room.ts` (a stretch of a room from disk), `store.ts` (setting and cache), `ask.ts` (the call, through `director/claude.ts`).
- `site/server/http/short.ts`: `POST /api/short` answers at once with what is kept and queues the rest; `/api/short-setting` reads and writes the model.
- `site/src/short/`: a row in view asks; the line, marked with ≈, lies over the cut words, which keep their place, so nothing moves. A step in the talk is one line high, and its words are exchanged. A department's page of talks shows that department's own words and has no short lines.

**The owner's words are never asked about.** A message they wrote is left out; so is a sentence that names them or repeats their words, and quoted speech is taken out. A row that shows their words, or a quotation, stays as it is.

**Kept** in the cache (`short-lines.json`) by the hash of model, prompt version, kind and text; a line that fails its check is kept as none and not asked again. A call that fails is tried again after ten minutes at the earliest.

**Costs:** only rows in view ask; 12 texts to a call; 40 calls a day at most; none while the pace is over, on a director from outside, or on a site for reading only.

**Tests** (`site/test/short*.test.ts`): the owner rule; a text that gives orders stays data; answers are checked for length and shape; a line is written once; one call at a time, the daily limit and the pace hold; a failed call leaves the words cut; the doors answer without waiting.
