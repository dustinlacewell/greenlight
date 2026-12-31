# The line for one graphics card

One job at a time may work on the card. Two at once, or a job cut off in the middle of a launch, can hang the driver. `greenlight card --help` says what a maker sees.

**A turn is an address.** Whoever listens at it has the turn. The system gives an address to one program only and takes it back when that program ends, however it ends. So nobody has to decide who works, and nobody has to clean up after the dead. The address is made from the folder of the line: `\\.\pipe\greenlight-SHA1` on Windows, a socket without a file on Linux. `card` and any other `--line NAME` have one each.

**The holder answers one question.** Whoever connects gets one line of JSON: `who`, `what`, `class`, `since` when, its `ticket` and its `programs`. The connection stays open, so all who wait hear at once when the holder lets go or dies.

**The line is a folder of tickets**, `cache/greenlight/queue/NAME/tickets/`. A ticket is called `CLASS-CAME-PROCESS-BEGAN-N.json` and holds `who`, `what`, `class`, `came`, `process`. On Windows the system deletes it with its program; elsewhere `BEGAN` tells whether its program still lives. First is the oldest living ticket of the highest class: quick (`--quick`, 30 seconds at most), ordinary, behind (`--behind`). An ordinary one that has waited ten minutes stands with the quick ones. Only the first tries to take the address. If it sleeps for 20 seconds while nobody has the turn, the next one may take it. Only `came` is a time of day, for others read it; whatever is waited for is measured by a clock that nobody can set back.

**Giving way** is for programs that take their turns themselves. Between two launches the holder looks into the folder. If a higher class waits, or its own class does and two minutes are over, however long it had waited itself, it gives the address back, lays a new ticket and waits. A job of the command keeps its turn until it ends.

## The files

| file | what it does |
|---|---|
| `../core/rules/line.ts` | the order of the tickets, on plain data |
| `line.ts` | the address, the tickets, a turn, a seat, the page and the log |
| `keeper.ts` | waits for one job, starts it, and stays until all that it started has ended |
| `send.ts`, `job.ts` | the command's side: sends the keeper off and reads along; the job's folder in `jobs/` |
| `system.ts`, `windows.ps1` | which programs run, and what a job has left running |
| `command.ts`, `place.ts`, `settings.ts`, `which.ts`, `bytes.ts` | what was typed, where the line lies, `queue.*` of `greenlight.json`, finding a program |
| `health.ts` | `greenlight card watch` |
| `freeze.ts`, `frozen.ts`, `client/on_start` | the frozen copy of `greenlight card send` |
| `client/greenlight_card.py` | one file for renderers in Python: the same line, a warm program's hand on it, and the rest for the person at the screen |

**Seats** are the same thing several times: `queue.seats` addresses that end in `-seat-0` and so on, with tickets in `seats/`. A program that loads beside the line has one. The last is kept for quick turns, whoever has waited longer. **Memory** has no account: a renderer asks the driver how much is free before it loads, lets go of the card if that is too little, and after three minutes tries all the same.

## Who dies, and what happens

The holder writes a page, `holder`, with every program that may use the card in its turn. A new holder reads the page of the one before. If it wasn't emptied, that one died, and the new one waits until all programs on it are gone. It also waits for programs that began inside that turn, which have tickets of the class `inside`.

A program is gone when the system says so of its handle. On Windows it loses its files, its address and its exit code up to a second before its memory.

**Pages never decide whether a turn is given back.** On Windows a scanner or a backup may keep any file shut for seconds. Whoever needs one tries for five seconds, says so where that matters, and goes on. A turn whose page could not be emptied leaves an empty file `over-TICKET` beside it. The log is written when the address is free already. If nobody can read the page of the one before, the new holder says so, waits for the programs `inside`, and begins.

- **The command:** nothing happens to the job, whether it runs or waits. Only Ctrl-C while it waits withdraws it.
- **The keeper, while it waits:** its ticket goes, and the command says that the job was ended from outside.
- **The keeper, while the job runs:** on Windows its helper (`windows.ps1`) ends the job and all that it started, stays until all of that is gone, and then the next one begins. Elsewhere they go on, and the next one waits until they have ended.
- **The job:** its turn ends when all that it started has ended.
- **A program that takes its own turns:** the next one begins when it is gone. If it only fails or hears Ctrl-C and goes on, the address is given back at once.
- **A fork of it**, elsewhere than on Windows, has neither the turn nor the address.
- **One that waits:** its ticket no longer counts.
- **A holder that hangs but lives** keeps its turn. A person must look.

## Why it is longer than 700 lines

Without the three files of the frozen copy it has about 1,400. The line itself is in there twice, because renderers in Python must hold the address in their own process, and may not need a program of Node beside each. Besides that: what only Windows can tell of a job's children (120, `system.ts` with its helper), files in somebody's hand and turns that are cut off in between (about 80), Linux and macOS (about 50), the senses that tell whether a person is at the screen, and the rest for them (about 110), the hand of a warm program (75), and finding and starting programs as a shell on Windows does (30).

## What is proved, and what isn't

`rule.test.ts` goes over all orders of up to three tickets of every class and age, and holds the Python to the same sums. `crowd.test.ts` lets programs in Node and Python take turns while one after another is killed, in its turn and on the way there, and the folder is read without a pause: never two, and all come to their turns. `line.test.ts` and `client.test.ts` kill commands, keepers and renderers, also with grandchildren that go on. `in-hand.test.ts` keeps files shut, spoils the page and stops programs in between; `gone.test.ts` has programs that take long to end; `trouble.test.ts` some that sleep or don't answer, and a clock that is set back. All in temporary folders and without a card, on Windows; once by hand on Linux, too.

Not proved, or known:
- macOS has never run. The address there is a file, and a lock on another file goes before it.
- A program that draws without asking can't be stopped from here. Nor one that leaves its group: by a session of its own on Linux and macOS, by `CREATE_BREAKAWAY_FROM_JOB` on Windows.
- What a renderer with its own turns starts itself isn't seen after it lets go, unless that asks for its turn, too.
- Two that ask the driver for room in the same moment may both hear yes. The driver then refuses one of them.
- A turn given `--behind` may wait for ever while others come. That is what the word means.
- If a program has ended, we believe that the driver has ended its work, too.
- A program `inside` a turn that is over: when it is ended, its ticket goes a moment before its memory, and the next one doesn't wait for that moment.
- On Windows the keeper looks every second what its job has started. If the job ends something younger than that and itself at once, the next one may begin while that is still ending. The same if somebody ends the keeper and its helper together.
- If `holder` can't be written for more than five seconds, the next one doesn't know what to wait for should this one die.
- A program `inside` asks the holder whether its turn still goes on. If that one hangs, it waits for the answer.
- If the clock is set back by less than ten minutes, those who come after that stand before those who came before it, for so long.
