# The board

`departments/production/open/board.md`: every job in hand, newest last. Written by `greenlight board`.

```markdown
---
what: every job in hand, who has it, when it began, how many minutes it may take
state: raw
basis: checked
from: written by greenlight board
---
# The board

| place | stage | who | began | minutes | what it hands over |
|---|---|---|---|---|---|
| harbour/first-boat | taken | boat-motion | 2027-03-01 15:00 | 60 | the fall in grey, 8 seconds |
| harbour/first-boat | at work | boat-sound | 2027-03-02 14:10 | 45 | the rope, the hull and the mud, one mix |
| - | waits | faster-mud | 2027-03-02 14:12 | 30 | the mud under 2 seconds a frame |
```

- `place`: `AREA/PIECE`, `AREA`, or `-` for work on the production itself.
- `stage`: `at work`, `back` (sent back to its maker) or any word of your own means it is running. `taken`, `dropped`, `waits` and `parked` mean it is not. `parked`: it was put down in the middle and will go on; what stands, what is missing and the next step lie on a page beside its program. A parked job is never late, and `greenlight clock` names it. When it runs again, its time begins anew.
- `who`: the name of the job. It is the same name in `begin`, `want`, the look-back and the review gate, and it is never used twice.
- `minutes`: how long it may take. A running job over its minutes is late.
- A cell never holds `|`; it is written as `/`.
- A row is a job if it has six cells and the fourth is a time. Where its minutes are no number, it has none. All other lines are kept as they are.
- The line under the table's head is the one whose cells are all dashes. A row whose place alone is `-` is a job.
