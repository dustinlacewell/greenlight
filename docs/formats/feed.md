# The feed of a piece

`areas/AREA/PIECE/room/feed.jsonl`: what makers put up on a piece while they work, and what everybody said beneath it. An area and a folder below a piece may have one too. One line is one event, newest last. It is only ever added to. Written by `greenlight feed`, and by the site when the patron comments.

```json
{"id": "rope-light-1", "when": "2027-03-02T14:03:05", "who": "rope-light", "what": "post", "kind": "test", "file": "studio/output/harbour/first-boat/rope-1.mp4", "words": "The rope alone, wet. Is it heavy enough?"}
{"id": "sound-2-1", "when": "2027-03-02T14:09:41", "who": "sound-2", "what": "comment", "of": "rope-light-1", "at": 2.5, "words": "It slackens here and I hear nothing"}
{"id": "patron-4", "when": "2027-03-02T14:20:12", "who": "patron", "what": "comment", "of": "rope-light-1", "to": "sound-2-1", "words": "I like that nothing is heard", "pictures": ["studio/vision/marks/harbour-first-boat/2027-03-02-1420-picture-k3f9aa.jpg"]}
{"id": "rope-light-2", "when": "2027-03-02T14:31:00", "who": "rope-light", "what": "took", "of": "patron-4"}
```

| key | what stands there |
|---|---|
| `id` | Who, and the how-manieth event of theirs in any feed. No two are the same. |
| `when` | Local time, with seconds. |
| `who` | A job, `director`, or `patron`. The patron is always `patron` here, whatever `greenlight.json` calls them. |
| `what` | `post`, `comment`, or `took`: "this comment changed my work". |
| `kind` | Of a post: `previz`, `test`, `study`, `question` or `take`. |
| `file` | Of a post: what it shows. Missing if there is nothing to show. |
| `words` | One line. Of a post: a whole sentence on what is different now, five words or more. |
| `touches` | Of a post: the departments it touches, a list. Older posts have none. |
| `asks` | Of a post: what it asks of them, one line. Older posts have none. |
| `of` | Of a comment: the post it stands under. Of a `took`: the comment. |
| `to` | Of a comment: the comment it answers, under the same post. |
| `at` | Of a comment: the second of the film it speaks of. |
| `pictures` | Of a comment: pictures that came with it, see [marks](marks.md). |

- A key with nothing to say is left out. A reader passes over keys and events it doesn't know, and over a line that is broken.
- `@NAME` in the words calls a job or a department, wherever they work.
- A post also stands in [the talk](room-talk.md) of the piece.

## For writers

- Add a line in one write to a file opened only for appending. No line may be lost when many write at once. Where the page ends in the middle of a line, the missing line end goes first in the same write, so that a cut-off line never takes the next one with it.
- Before you look for the next free `id`, take the lock `CACHE/greenlight/feed/WHO.json.lock`, and keep it until the line is written ([page heads](page-heads.md) says how a lock works).

## Who is told of what

At once: the maker of a post, of every comment beneath it. The writer of a comment, of an answer to it. Who is called by name. And on a piece one follows: everything the patron and the director say.

Together, every quarter of an hour at most or when one posts something oneself: the other posts and comments on the pieces one follows. One line for each post, five lines at most.

Who runs `greenlight begin` on a piece or posts there follows it. The lines stand beneath the answer of every `greenlight` command in a shell that has `GREENLIGHT_ME=NAME`, or come with `greenlight feed waiting NAME`.

`CACHE/greenlight/feed/WHO.json` holds what a maker follows and was told. If it is lost, they are told again. What the director's program [handed to a maker between its steps](news.md) counts as told too.

## Asleep

`greenlight feed sleep WHO AREA/PIECE ["what I wait for"]`: a maker with nothing useful to do now says so and ends its turn. It writes no event. It stands in `WHO.json` as `asleep`: `{"since": "2027-03-02T14:40:00", "place": "harbour/first-boat", "waits": "the camera"}`.

A maker is asleep while `since` is less than an hour ago, it has posted or commented nothing after it, and the director's program has not [woken or let go](news.md) it since. `greenlight board` and `greenlight clock` call it asleep and not late.

## What the patron has read

The bell on the site tells the patron of an answer to words of theirs, of a comment in a thread they spoke in, of their name and of a film that newly waits for them. A message on the director's page ([directors-talk.md](directors-talk.md)) counts beside that page in the menu instead, by the same marks. The bell never tells of what makers say among themselves.

`CACHE/greenlight/feed/patron.json` holds what they have read, for the desk and the phone alike: `since`, a time in milliseconds before which all is read, and `read`, the names of what was read after it. The site writes it whole, under its lock. If it is lost, the bell begins anew and all that is there counts as read.
