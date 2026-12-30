# Pace

Two things run out: the week's budget of tokens, and the graphics card.

**The budget.** Write into `greenlight.json` when the week starts and ends, and how much of it may be used. Then once an hour `greenlight pace`. While the site runs it knows how much is used; else type the percentage that your agent's program reports: `greenlight pace USED`. It says whether you are over the line, under it or on it. Over: finish what runs and begin nothing. Under: begin the next thing that is wanted anyway.

**The five hours.** A plan has a second limit that is reset every five hours. `greenlight pace` and `greenlight clock` say how much of it is used, and when it will be full if that comes before the reset. The site wakes the director once when 80 % is used and the rest will not last: then begin no new maker until the reset.

What costs most is an agent with a long past, since it sends all of it again with every step. Fresh makers with narrow briefs are cheaper, and they see more.

**The graphics card.** `greenlight card run WHO "what" -- COMMAND` waits for its turn, runs the command and leaves. Who came first goes first, but quick turns go before the others: `--quick 5` is your word that this one takes five seconds, and up to thirty count as quick. An ordinary turn that has waited ten minutes stands with the quick ones, so nobody waits forever but those who asked for it with `--behind`. If a program dies, its place is free at once: no list to clean up. If only the command dies, or its shell is closed, the job goes on and keeps its place until it ends. `greenlight card send WHO "what" PROGRAM.py` runs a frozen copy of the program, so everybody may go on editing while it waits. `--line editor` keeps a second line for anything else there is only one of.

**The hour.** `greenlight clock` names what waits: words of the patron nobody answered, late jobs, open requests, silent departments. Then `greenlight gate hour` asks what the patron can look at now that they couldn't an hour ago.

**While you wait** for something long, `greenlight watch` ends as soon as the patron writes, comments, grades, gives a heart or brings a file. It hands out each thing once.
