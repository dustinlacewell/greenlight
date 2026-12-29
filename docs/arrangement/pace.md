# Pace

Two things run out: the week's budget of tokens, and the graphics card.

**The budget.** Write into `greenlight.json` when the week starts and ends, and how much of it may be used. Then once an hour `greenlight pace USED`, with the percentage that your agent's program reports. It says whether you are over the line, under it or on it. Over: finish what runs and begin nothing. Under: begin the next thing that is wanted anyway.

What costs most is an agent with a long past, since it sends all of it again with every step. Fresh makers with narrow briefs are cheaper, and they see more.

**The graphics card.** `greenlight card run WHO "what" -- COMMAND` waits for its turn, runs the command and leaves. Short jobs go first, but nobody waits forever. Your word helps: `--quick 5` says that this turn takes five seconds. If a program dies, its place is free at once: no list to clean up. If only the command dies, or its shell is closed, the job goes on and keeps its place until it ends. `greenlight card send WHO "what" PROGRAM.py` runs a frozen copy of the program, so everybody may go on editing while it waits. `--line editor` keeps a second line for anything else there is only one of.

**The hour.** `greenlight clock` names what waits: words of the patron nobody answered, late jobs, open requests, silent departments. Then `greenlight gate hour` asks what the patron can look at now that they couldn't an hour ago.

**While you wait** for something long, `greenlight watch` ends as soon as the patron writes, comments, grades, gives a heart or brings a file. It hands out each thing once.
