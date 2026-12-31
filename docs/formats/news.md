# News between the steps of a maker

The director's program reads [the feeds](feed.md) for its makers, so that nobody has to ask for news. It holds for a maker whose own command named its job (`greenlight begin JOB ...` or `greenlight feed sleep JOB ...`) and which follows a piece. Any other maker gets nothing and is never held.

## Between two steps

What it has not heard yet is handed to it with the result of its step. Nothing new: nothing is added.

- A call by `@NAME` (the job or its department), an answer to it, a comment under its own post, and what the patron or the director says on its pieces: the whole words.
- Every other post on its pieces: one line with who, what kind, the sentence, `touches`, `asks`, the id and the file.
- Every other comment on its pieces: one short line.
- Its own posts and comments: never.

When [the pace](pace.md) changes between under, on, over and "the five hours run out", a maker hears one line at its next step, once.
While too much is used (the week is over its line, or the five hours are used more than 5 % faster than they pass and would run out before their reset), every maker hears it with a step, also one of no shot, and again every 15 minutes. The director hears it at the end of whatever is sent to it, and between its own steps every 15 minutes. It is never a message of its own.

## A maker that sleeps

A maker that [said it sleeps](feed.md) and ends its turn in the background is held, without a step and without a token. It is woken, with all it has not heard, by a call by name or a new film on its pieces. Calls that come close together wake it once.

It is let go of, and is then finished, after 55 minutes, when its job or its shot is taken, dropped or parked on [the board](board.md), when the director stops it, when the account is changed, and when the director's program ends. A held maker is not work in hand.

Claude Code ends a background agent that shows no progress for ten minutes. The director's program raises that limit (`CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS`) past the time a maker is held, so a maker that truly hangs is noticed later too.

## The file

`CACHE/greenlight/news/WHO.json`, written whole by the director's program only:

```json
{"told": ["rope-light-1"], "woke": "2027-03-02T14:52:10"}
```

- `told`: what was handed to it. `greenlight` does not tell it again.
- `woke`: when it was last woken or let go of. A sleep from before that is over.
