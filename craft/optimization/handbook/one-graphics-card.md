---
what: how many makers share one graphics card without waiting on each other
state: argued
basis: from use
from: shared craft of Greenlight
---
# One graphics card

- **Everybody goes through the line:** `greenlight card run WHO "what" -- COMMAND`. Two renders at once are slower than one after the other, and when memory runs out both are gone.
- **Send a frozen copy.** `greenlight card send WHO "what" PROGRAM.py -- ARGUMENTS`. Code that is changed while a job waits or runs can stop the card, and it needn't be you who changes it. Results go to the output or the cache by their full path: what a program writes beside itself lies in the copy.
- **Hold it for minutes, not for hours.** Render in blocks and let others in between. A program in Python lets others in between two pictures with `turn.step_aside()` (`greenlight.queue.line`).
- **Load before your turn, not in it.** With `--own-turns` a program loads and compiles while others draw, takes the card at its first launch and is off it two seconds after its last. It must draw through `greenlight.queue.hand`, every launch of it. Prove that first: the same picture both ways, bit for bit.
- **Say it when you are quick.** `--quick 5` goes before the long ones. Hold the card three times as long, and your word doesn't count for seven turns.
- **`--behind`** for what nobody waits for: the long run of the night.
- **Watch the memory, not only the time.** A program that stays loaded keeps its memory between turns. Two of them may not fit.
- **An empty card is a loss too.** `greenlight card status` says how much of the last hour somebody held it. Under half in the middle of the day: makers are thinking when they could be looking at grey.
- **The card is gone or too hot?** `greenlight card watch` says so in one sentence. Don't start everything again at once: first one small still.
- **Leave some of it to the person at the screen.** Launches under .03 seconds, and `greenlight.queue.share` between them. It gives them their part while they are there, and takes all when they are gone.
- **Never kill a program that draws.** A program that dies in the middle of a launch can take the driver with it, and then everybody's work is gone. Let it end between two launches. For the same reason no `timeout` round `greenlight card run`.
- **Never stop a program you didn't start.** Ask in the room.
