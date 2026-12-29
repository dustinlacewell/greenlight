# The card's line

Who draws on the graphics card, who waits, and who has drawn. It lies in `CACHE/greenlight/queue/card/`; another line (`--line NAME`) in a folder of its own beside it. The command writes it, the site only reads.

| page | what it holds |
|---|---|
| `tickets/*.json` | One file for each program that waits. |
| `holder` | The program at work. Text of JSON, filled up with spaces. |
| `within/*.json` | Programs that began inside a turn: `{who, what}`. |
| `log.txt` | One line of JSON for each turn, newest last. |
| `seats/`, `memory/`, `senders/` | Files that programs keep locked; who has a seat, how much memory each has, who sent a job. |
| `warm-start-stopped.txt` | Only there after an error of the driver: why nobody starts warm. |

**Only a locked file counts.** Each program keeps its file open and locked. When it ends, however it ends, the system lets go of the lock, and the next one clears the file away. So a reader must not believe a file that lies there: `greenlight card status` says who truly lives.

Frozen copies lie in `CACHE/greenlight/frozen/WHO-DATE-TIME-NUMBER/`, each page at its place below the top of the production. (or where `queue.frozen` says). A copy goes after two weeks; it is known by the empty file `.greenlight-copy`. `reads-living-code.txt` in it names the living pages that the job read all the same, one a line.

A ticket, and the holder:

```json
{"who": "light", "what": "frame 12 of 40", "behind": false, "came": 1800000000.1, "gave": [], "guess": 42.0,
 "said": 5.0, "ticket": "01800000000100000000-4711-0.json", "since": 1800000020.5, "old_lock": "844424930132", "process": 4711}
```

- `came`: since when it waits, in seconds since 1970. `guess`: how long its turn will take. `said`: its maker's own word for that, if it counts.
- `behind`: it gives way to all others. `gave`: the tickets it has just stood aside for; it comes after them.
- Only the holder has `since`, `process` (who took the turn; the job it started may be another program) and `old_lock` (the number on the disk of the older lock that we have put in place).
- `left` or `over`: the turn has ended, but a program that it started still runs. The line stays shut until that has ended, too.

A line of the log:

```json
{"who": "light", "what": "frame 12 of 40", "began": 1800000020, "waited": 20.4, "held": 41.2, "end": "done", "said": 5.0, "broken": false}
```

- `end`: `done`, `failed` or `died`. How long a job will take is learned only from turns that are `done`.
- `broken`: it held more than three times as long as its maker said.
