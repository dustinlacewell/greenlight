# The card's line

Who draws on the graphics card, who waits, and who has drawn. It lies in `CACHE/greenlight/queue/card/`; another line (`--line NAME`) in a folder of its own beside it. The command and `card/client/greenlight_card.py` write it, the site only reads. [How the line works](../../card/README.md).

| page | what it holds |
|---|---|
| `tickets/*.json` | One file for each program that waits, or that works inside the turn of another (`inside-…`). |
| `holder` | The program at work. Text of JSON, filled up with spaces. `{}`: nobody. After a loss of power there may be anything in it. |
| `over-TICKET` | Empty. The turn of this ticket is over, though `holder` still names it: somebody had that page in hand. It goes when `holder` is written again. |
| `log.txt` | One line of JSON for each turn, newest last. |
| `seats/*.json` | One file for each program that waits for a seat. |
| `jobs/WHO-…/` | What a job of the command writes while it runs: `out`, `err`, `keeper` (the number of its program), `taken` (it has begun, or was withdrawn), `end` (its exit code). |
| `warm-start-stopped.txt` | Only there after an error of the driver: why nobody starts warm. |

**A file is no proof.** A program can be ended before it empties `holder`, and elsewhere than on Windows its ticket stays, too. So a reader looks whether the `process` still runs. Who truly holds the turn is whoever answers at the line's address: `greenlight card status` asks there.

Frozen copies lie in `CACHE/greenlight/frozen/WHO-DATE-TIME-NUMBER/`, each page at its place below the top of the production (or where `queue.frozen` says). A copy goes after two weeks; it is known by the empty file `.greenlight-copy`. `reads-living-code.txt` in it names the living pages that the job read all the same, one a line.

A ticket, `tickets/quick-01800000000100000000-4711-0-0.json`, named by its class, when it came in billionths of a second, its process, when that began (0 on Windows) and a number:

```json
{"who": "light", "what": "frame 12 of 40", "class": "quick", "came": 1800000000.1, "process": 4711}
```

The holder:

```json
{"who": "light", "what": "frame 12 of 40", "class": "quick", "came": 1800000000.1, "ticket": "quick-01800000000100000000-4711-0-0.json",
 "since": 1800000020.5, "process": 4720, "programs": [{"process": 4711, "began": "134431454168692478"}, {"process": 4720, "began": "134431454179312250"}]}
```

- `class`: `quick`, `ordinary`, `behind`, or `inside` for a ticket that is no place in the line. A page of the older line in Python has none; the site takes it from its `guess` and `behind`.
- `came`, `since`: since when it waits and since when it works, in seconds since 1970.
- `process`: the job, or the program that takes its own turns. `programs`: all that must have ended before the next one may begin. `group`, elsewhere than on Windows: the process group of the job.

A line of the log:

```json
{"who": "light", "what": "frame 12 of 40", "began": 1800000020, "waited": 20.4, "held": 41.2, "end": "done"}
```

- `end`: `done`, `failed` or `died`. For one that died nobody knows how long it held, so `held` is 0.
