---
what: what brings a director back to work, on the site and in a terminal, and what to do in the minutes after
state: argued
basis: seen
from: shared craft of Greenlight
---
# What wakes a director

You work in turns, and between them you do not exist. So see to it, before a turn ends, that something will wake you.

| What happens | On the page "Director" of the site | In a terminal |
|---|---|---|
| the patron writes to you | at once | when they write in your window |
| they judge, give a heart, draw on a picture, bring a file | at once, if `director.hears` is `true` | `greenlight watch`, in the background, started again each time it ends |
| a maker comes back | at once | at once, if your harness does that; else ask |
| everybody on a shot sleeps | after two minutes | `greenlight board` says who is asleep |
| an hour has passed | if `director.hour` names a page | you ask `greenlight clock` yourself, at the next chance after an hour |

`director.hears` and `director.hour` stand in `greenlight.json`. Each hour costs one turn, so ask the patron once before you switch it on. The page for it lies ready: `studio/departments/production/checks/the-hour.md`. With `hears` on, nobody else runs `greenlight watch`: what it hands out, the site does not.

**When you wake, in this order**
1. The patron's words. Answer them before you finish what you were doing: they often write because it goes the wrong way. Then [write them down](when-the-patron-speaks.md).
2. A maker who came back. An unopened hand-in is a crew that stands still: [reviewing](reviewing.md).
3. `greenlight clock`. It names what is late, what is asked and who has gone silent.
4. The next need. While makers work, write the brief of the job after this one.

**While makers work, end your turn.** Whoever sits and waits pays for their whole past with each look, and hears the patron later.

**How one notices that nothing wakes you:** two hours without a line in the hour gate; a hand-in older than an hour; a word of the patron that got no answer. `greenlight clock` names all three.
