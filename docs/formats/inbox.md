# The inbox

`cache/greenlight/director/inbox.json`: everything that wakes the director and is not dealt with, and the names of what was. The director's program writes it, whole, under its lock ([how](page-heads.md)). It belongs to one computer. What the patron types on the page "Director" does not stand here: [the talk](directors-talk.md) keeps it.

```json
{
 "items": [{"id": "verdict:harbour:2027-03-02 14:03:studio/output/a/b/x.mp4", "from": "page", "words": "...", "at": 1804000000000,
            "state": "waits", "tries": 0, "notBefore": 1804000300000, "why": "there was no connection to Claude"}],
 "done": {"heart:studio/output/a/b/x.mp4:2027-03-02 14:05": 1804000000000},
 "failed": [{"id": "plan:p-8be21d33:1804000000000", "why": "no reason was given", "at": 1804000000000}],
 "pages": {"since": 1804000000000, "watched": 1803990000000.5}
}
```

| key | what stands there |
|---|---|
| `items` | `state`: `waits`, or `handed`: a turn has it and has not ended. `tries`: turns that broke off for no known reason. `notBefore`: not handed over before this time. `why`: the last turn that had it broke off. |
| `done` | The names of what was dealt with, and when. |
| `failed` | Three turns broke off over it. The talk says so. |
| `pages` | Since when the pages are listened to; `watched`: the time of the `watch.json` taken in last. |
| `blind` | `true`: the page was begun anew, and the first listing is all taken for told. |

## The names

A name belongs to the thing, never to the sentence that tells of it.

| name | the thing |
|---|---|
| `note:PIECE:TIME:HASH` | a line of [the notes](notes.md); `HASH` of their own words |
| `comment:ID:TIME` | a comment in [a feed](feed.md) |
| `answer:SIGN:HASH` | an answered [question](questions.md) |
| `verdict:PAGE:TIME:FILE` | [a verdict](verdicts.md); where it names no file, `on "TITLE"` |
| `heart:FILE:TIME` | [a heart](hearts.md) |
| `file:PATH:BYTES` | a file in the intake |
| `plan:ID:TIME` | a run of [a planned event](planned.md), by the time it was due |
| `hour:TIME` | the hour that began then, and is over |
| `five:TIME` | the warning of the five hours that are reset then |
| `stand:PLACE:JOB@TIME,...` | everybody on a shot sleeps, since these times |

A second thing of the same name ends in `#2`.

## The rules

- A thing is written down as `handed` before the words are sent, and leaves only when a turn that had it has ended well. What was sent in the middle of a turn counts only once the director has taken it up.
- A turn that broke off at the limit: it waits for the reset. Signed out, no network, Claude not installed: half an hour. Claude overloaded: five minutes. None of these counts against it. Any other break: again after five minutes, and after the third it is put aside.
- A turn that ended well lets everything that waits go at once. So does the button "Retry".
- Words that may have come before say so.
- A name leaves `done` only when its source cannot produce it again. For what stands on a page: its page is listed without it, and it was done a month ago.

## The pages

`greenlight watch --json` prints one line, a list of all there is: `[{"id": "...", "words": "...", "unnamed": false}]`, and again whenever something is new. `unnamed`: a verdict that names no file. It remembers nothing.

`cache/greenlight/watch.json` (what `greenlight watch` without `--json` told) and `director/five.json` are read only to take for done what was told there. The first time the pages are listened to, what `watch.json` holds counts as told, and so do the verdicts that name no file; where there is no `watch.json`, all of it does.

## A shot where everybody sleeps

When every job that runs on a place of [the board](board.md) sleeps ([feed](feed.md)), for two minutes or more, the director is told who waits for what. Once for each such stand.
