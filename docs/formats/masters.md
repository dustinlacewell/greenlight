# Masters

`masters/NAME.md`: the one standing version of a thing that the film shows more than once, with everything that was loved in it. Laid down by `greenlight new master`, written by the crew, read by `greenlight begin`, `masters`, `sent` and `find`.

```markdown
---
what: the boat that lies down in the mud
state: argued
basis: seen
from: boat-fall, 2 March 2027
---
# The boat
places: harbour
program: studio/stock/matter/boat
picture: studio/output/harbour/first-boat/tilt-2-at-6.png

## Must be there
1. Wet mud that shines where the hull has pressed it. ("The mud is what I believe.")
2. One end touches first, and the other a moment later.

## Kept for later
- The boat with its lamp on, from the third try.
```

- `places`: the areas and pieces in which it is met, with commas or spaces; `film` means everywhere. `begin` names the master to everybody who works there. It hands it over whole where `places` names the very piece, or the task speaks of the thing by its name.
- `program` and `picture`: from the top of the production. The program is where the next version begins. The picture is what a new piece is held against.
- **`## Must be there`** makes the page a master. Each line is one thing somebody can look for in a picture, with the patron's words behind it. A number keeps its meaning: a new line goes to the end.
- A page in this folder without that heading is only a page.

## What was looked at

`masters/checked/NAME-MARK.json`, one for each piece, written by `greenlight masters`. `MARK` is the mark of the file's bytes, as in [the sent list](sent-list.md): a changed file is looked at again.

```json
{
 "file": "studio/output/harbour/first-boat/tilt-3.mp4",
 "shows": ["boat"],
 "seen": {"boat 1": {"word": "yes", "saw": "a bright rim of wet mud under the hull"}, "boat 2": {"word": "weak", "saw": "both ends land almost together"}},
 "without": {"boat 2": "in this shot it falls behind the wall, so nobody sees it land"}
}
```

- `word`: `yes`, `weak` or `no`, as the looker said it.
- `without`: what is missing on purpose, and why.
- `shows` is empty when nothing in the piece has a master; then `none` says why.
- `greenlight sent` lets a piece through when each line of each master it shows is seen or left out on purpose. The masters count as they stand that day: a line added later is looked for, too.
