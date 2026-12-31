# The log of a place that a crew was called to

`areas/AREA/PIECE/room/deliverable.jsonl`: who was called, came, slept, woke and left. One event a line, newest last, only ever added to. Written by `greenlight deliver` and by the program of the rooms. How a place stands is never written down: it follows from the events (`core/rules/deliverable.ts`). [What it is for](../arrangement/deliverables.md).

```json
{"at": "2027-03-02T14:03:05", "is": "ordered", "by": "director", "words": "The boat lies down, and nobody sees it.", "departments": ["motion", "sound"], "jobs": {"motion": "first-boat-motion", "sound": "first-boat-sound"}, "from": {"talk": 812, "feed": 0}}
{"at": "2027-03-02T14:03:31", "is": "briefed", "department": "sound", "job": "first-boat-sound", "file": "cache/greenlight/deliver/first-boat-sound.md", "read": 7200, "written": 410}
{"at": "2027-03-02T14:03:33", "is": "starts", "department": "sound", "job": "first-boat-sound", "why": "ordered", "to": {"talk": 812, "feed": 0}, "fresh": true}
{"at": "2027-03-02T14:03:36", "is": "session", "department": "sound", "job": "first-boat-sound", "session": "1f0c"}
{"at": "2027-03-02T14:05:10", "is": "heard", "department": "sound", "job": "first-boat-sound", "to": {"talk": 1090, "feed": 0}}
{"at": "2027-03-02T14:09:44", "is": "ends", "department": "sound", "job": "first-boat-sound", "how": "rests", "tokens": {"first": 17000, "read": 210000, "written": 3100}, "words": "The creak stands."}
```

| `is` | what stands there |
|---|---|
| `ordered` | A crew is called. `jobs`: the name of each department's job, never used before. `from`: where the pages of the room ended behind the order. A new one after `finished` begins a new round. In every event of one agent, `job` tells it from the one of the round before. |
| `joins` | A department was called in later, `by` whom. The room is handed to it from the call of the crew on. |
| `briefed` | The page a department was prepared with, and what the small model read and wrote for it. `failed`: what went wrong; mostly the page is there all the same. An empty `file`: none could be written. |
| `starts` | `why`: `ordered`, `patron` or `lead` (the patron or the director spoke), `called` (by name), `news` (the rest) `again` (it had broken off) or `goes on` (a pause had stopped it). `to`: how far the room is handed to it with its first words. `fresh`: it remembers nothing from before. |
| `session` | The session it is gone on with. |
| `heard` | The room was handed to it up to there while it worked. With `why` it lay still, waiting for a program of its own. |
| `stopped` | It was told of a pause while it worked. `over`: and that the pause is over. |
| `ends` | `how`: `rests`, `broke`, `cut` (its program was ended) or `moved` (a newer version takes it over). What `starts` and `heard` handed over counts only after `rests`. `tokens`: `first` is what it had read before its first step, the others are those of the whole turn, a page that stays in its memory counted again at each step. `until`: in epoch milliseconds, not to be tried before. `lost`: its session is gone. |
| `paused`, `goes on`, `finished` | `by` whom, and for a pause `why` |
| `limit` | So many `wakes` without a word of the patron or a `goes on`. |
| `linked`, `made for` | `place`: a study made for this place; and at the study, the place it was made for. `from`: where the study's feed ended then; what is older stays there. |
| `brought` | The feed of a linked place is said in this room up to the byte `to`. |

- `talk` and `feed` count bytes of [the talk](room-talk.md) and [the feed](feed.md). Both only grow; where one was shortened by hand, its last 2000 bytes count as new.
- An event one does not know, and a broken line, are passed over.
- `room/pinned.md` holds what two of the crew must agree on, one line each. They write it by hand.

## Beside it

In `cache/greenlight/director/`: `rooms-version` is the code the site wants the program of the rooms to have; one of another version leaves as soon as nobody works, and after 20 minutes at the latest. `rooms.json` says which copy it runs from, and a release spares that one. `rooms.log` is what the program says. One program for each production; it goes on without the site and leaves when nobody is called together. In `cache/greenlight/deliver/` lie the briefings.
