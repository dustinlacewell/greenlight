# Verdicts

What the patron said of a finished thing, word for word. One page for each area: `verdicts/AREA.md`. Something that belongs to no area goes to `verdicts/film.md`. The newest entry stands on top.

Written by `greenlight verdict` (when they spoke to the director) and by the site (when they typed it there). Read by `greenlight begin`, `find`, `clock` and by the site.

```markdown
---
what: the patron's verdicts on harbour, newest first
state: argued
basis: recorded
from: written by greenlight as it happened
---
# Verdicts: harbour

## The boat goes over
- **the work:** `studio/output/harbour/first-boat/tilt-2.mp4`
- **words:** "Now it has weight. The rope is what sells it, I heard it before it moved." (2027-03-02 14:05; typed in the site)
- **pictures:** {picture studio/vision/marks/first-boat/2027-03-02-1404-picture-k3f9aa.jpg}
- **verdict:** loved
- **about:** motion, sound
- **what came of it:** The rope leads every fall from now on. The second boat is made that way. (2027-03-02 14:40)

## The boat goes over
- **the work:** `studio/output/harbour/first-boat/tilt-1.mp4`
- **words:** "It tips like a toy." (2027-03-01 18:20; said to the director)
- **verdict:** refused
- **about:** motion
```

| line | needed | what stands there |
|---|---|---|
| `## ` | yes | A title in plain words, or the name of the file. |
| `the work` | where it is known | The file, in back quotes. A verdict that names no file is a verdict all the same. |
| `words` | yes | Their words whole, in straight double quotes. After them in brackets the time, a semicolon, and where they said it. `""` means: they pressed a grade and said nothing. Double quotes inside their words become single ones. |
| `pictures` | no | Pictures they sent with it, each `{picture PATH}`. |
| `verdict` | yes | `loved`, `liked`, `mixed` or `refused`. |
| `about` | yes, may be empty | The departments it concerns, with commas. |
| `what came of it` | no | What the crew did, in plain words, and when. An entry without it is unanswered, and `greenlight clock` names it. |

Rules:

- Their words are never shortened, corrected or joined.
- The same file may have several entries. Each stands alone.
- A `## ` block is an entry if it names a file or has a line of `words` or of `verdict`.
- Lines with other names (`- **also:**`, `- what is in it:`) may follow. Readers ignore what they do not know.
- A line of the form `- reading, not theirs: ...` is the director's reading. Never show it as the patron's.
