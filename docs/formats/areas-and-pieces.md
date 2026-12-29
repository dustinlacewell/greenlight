# Areas and pieces

A film is made of **areas** (a place, a part, a chapter), and an area of **pieces** (a shot, a scene, a sound). Each is a folder: `areas/AREA/PIECE/`. Names are small letters, digits and dashes.

| page | what it holds |
|---|---|
| `areas/AREA/the-way-through.md` | The pieces of the area in their order. The one place that says what comes after what. |
| `areas/AREA/won.md` | What was loved here and must not be lost. |
| `areas/AREA/PIECE/idea.md` | The piece in one plain sentence, what the film needs there, what the patron said of it. |
| `areas/AREA/PIECE/room/talk.md` | [The talk](room-talk.md) of all departments about it. |
| `areas/AREA/PIECE/room/feed.jsonl` | [The feed](feed.md): what was put up while it was made, and the comments. |

The way through:

```markdown
---
what: the way through harbour
state: argued
basis: argued
from: the director
---
# Harbour

The sea goes out and does not come back. We learn it from the boats.

| piece | name | seconds | state | what happens |
|---|---|---|---|---|
| quay | The quay | 20 | loved | Fog. A lamp. The sound of water leaving. |
| first-boat | The first boat | 30 | shown | A rope goes tight, and a boat lies down on its side. |
| all-boats | All the boats | 45 | planned | Then all of them, one after another, away from us. |

From quay to first-boat: we hear the rope while we still look at the lamp.
```

- `piece`: the folder's name. Rows stand in the order of the film.
- `state`: `planned`, `concept`, `test`, `shown`, `loved`, `done` or `dropped`.
- `seconds`: a number, a guess is fine.
- A folder without a row, or a row without a folder, is named by `greenlight place`.
- The order of the areas: the lines `1. AREA: one sentence` in `vision/the-work.md`. An area that is not named there comes after the others.
