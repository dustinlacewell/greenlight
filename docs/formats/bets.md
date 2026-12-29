# The bets

`site.bets` in [greenlight.json](../greenlight-json.md) names the page, for example `studio/record/bets.md`. Before the patron chooses among options, the crew writes down which one it bets they will take. A program of your own writes the page; the site only reads it.

```markdown
---
what: which option the crew bet on before the patron chose, newest first
state: argued
basis: checked
from: written before each choice
---
# Bets

## 2027-03-01 18:10 | harbour/quay
- bet: 2
- sure: fairly
- why: They took the emptier picture both times before.
```

- The heading: when the bet was made, and the piece, as [the notes](notes.md) name it.
- `bet`: the option's number in [the sent list](sent-list.md). Further lines are for the crew; the site shows none of them.
- A bet belongs to the options sent for that piece on the same day, before it. Of two bets on the same options the later one counts.

**Sealed until the choice.** Until the patron has chosen, the site says only that a bet stands, and does not send the page to anybody. A choice is an answer to the options, a good mark on one, or a mark on every one. An answer taken back seals the bet again.

**How it did.** `Hit`: they took this one alone. `Half`: this one among others. `Missed`: any other, or none.
