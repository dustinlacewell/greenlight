# The line for one graphics card

One job at a time may work on the card. Two at once, or a job cut off in the middle of a launch, can hang the driver. So one program, the **broker**, decides who works, and everybody else asks it. What it decides stands in one pure function that is tried in every state a small line can reach. `greenlight card --help` says what a maker sees.

## Who is who

    greenlight card run/send ─┐                                 ┌─ keeper.ts ── the job
                              ├── named pipe ── broker.ts ──────┤      (writes into files; the command reads them along)
    greenlight_card.py ───────┘                  │              └─ pages.ts: turn.json, loaded.json, log.txt
                                                 └─ core/rules/turns.ts: step(state, event) -> { state, effects }

- **The broker** is started by the first who needs it, as nobody's child, and ends after half a minute in which nobody did. The system allows one listener at one address, and the address is made from the folder of the line.
- **The keeper** starts one job and stays until it ends, whatever becomes of the command and the broker. If the job leaves programs running, even with exit code 0, the command says so and returns, but the turn goes on until they have ended too. Windows finds them by a job object, the others by the process group. On Windows the job, and all that it started, ends with its keeper.
- **The command** may be stopped at any time. A job that has begun goes on, and the line stays shut until it has ended.
- **`client/greenlight_card.py`** is for renderers in Python that take their turns themselves. `client/on_start` notes which living code a frozen job reads all the same.

## The one rule

A turn is written down, with the number of each program in it and the time that program began, **before** anybody is told `yours`. So whoever reads `turn.json` knows who may be at work, whatever has died since. A turn ends in two ways only: its program says `done`, or the system says that every program in it is gone. When nobody can tell, the line stays shut and says so. The same holds for a page that can't be read.

A new broker reads that page and lets the turn stand. It lets nobody new in for 3 seconds, so that those who waited come back and the order is kept.

## The messages

One line of JSON each way. A connection begins with `{"hello": PROCESS, "sender": {…}}`. The answer says who we are to the broker.

| `ask` | with | answer |
|---|---|---|
| `turn` | `ticket who what behind came gave said inside` | every half second `{turn: wait, say?}`, then `{turn: yours, inside, since}`, or `over`: nobody wants it any more |
| `send` | the same, `warm` | the broker starts the job: `began`, then `{turn: ended, end}`, or `failed` |
| `seat` | the same | `{seat: true}` |
| `mine` | `ticket` | after a new broker: `yours` or `no` |
| `wonder` | `ticket after` | `{ours, give, waits, over}`: may I go on? |
| `done` | `ticket end last` | `{done: true}` |
| `name` | `ticket process` | `{noted: true}`: the keeper names its job, before the job begins (Windows: just after) |
| `room` | `bytes` | `{room}`: is there memory on the card for so much in all? |
| `share` | | `{free, rest, worth, longest}`: how a renderer rests for the person at the screen |
| `trouble` | `words` | nobody starts warm until somebody has looked |
| `above`, `status` | | who started me; who works and who waits |

After a lost connection the same is said again to the next broker. The names of the tickets are chosen by those who ask, so asking twice is asking once.

## The files of a line: `cache/greenlight/queue/NAME/`

`turn.json` and `loaded.json` (seats, memory) are the truth. `holder` and `tickets/` are written for readers only: the site shows them. `log.txt` has one line of JSON for each turn, and the length of the next one is guessed from it. `jobs/` keeps what each job wrote. `broker.txt` says why a broker ended by an error.

The line that `src/greenlight/queue` keeps in Python must be empty before this one takes its place. On Windows each sees the other in `holder` and waits, so they don't draw at once, but neither knows the order of the other.

## What is proved, and what isn't

`site/test/card/every-state.test.ts` walks through every state of small lines: a program that keeps its turn, one that gives way to all, a job whose command is stopped, a program started inside a turn. Brokers and programs die at any step, also between two effects, and messages cross. In each state: never two on the card; the turn of a dead program ends; the turn of a living one never ends without its word; whoever waits can still get there. Three mistakes put into a copy of `step` are each found, with the shortest way to them.

`line.test.ts`, `client.test.ts`, `freeze.test.ts` and `command.test.ts` do the same with real processes, in temporary folders and without a card. The sums of `core/rules/` are compared with the Python on thousands of random inputs.

Not proved:
- that the shell does what `step` says. The tests above only try it;
- more than three programs at once, other than by the twenty of `line.test.ts`;
- that a program which was told `yours` is well-behaved: one that draws without asking can't be stopped from here;
- a program that a job starts and that leaves its group: with a session of its own on Linux and macOS, by `CREATE_BREAKAWAY_FROM_JOB` on Windows. Nor what a renderer that takes its own turns leaves running between them: it has its seat, not the card;
- a driver that goes on working for a program that has ended. The system says the program is gone, and we believe it;
- macOS: the address there is a file with a lock before it, and that has never run.
