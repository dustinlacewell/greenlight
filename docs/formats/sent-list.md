# The sent list

Everything that was laid before the patron: `verdicts/sent.md`, newest first. Written only by `greenlight sent`, which refuses a file that has not passed its gate, and a film no stranger has seen.

```markdown
---
what: what was shown to the patron, newest first
state: argued
basis: checked
from: written by greenlight as it happened
---
# Shown to the patron

- 2027-03-02 13:50 | `studio/output/harbour/first-boat/tilt-2.mp4` | 802425d3c22c | The boat falls over again, now the rope goes first. It comes after the empty quay. The mud is still a stand-in.
- 2027-03-01 18:02 | `studio/output/harbour/quay/morning-b.png` | aff52f844959 | Option 2: Fog. The far wall is gone, only the lamp is left.
- 2027-03-01 18:02 | `studio/output/harbour/quay/morning-a.png` | d84f54846a22 | Option 1: Clear. The whole harbour lies open.
```

A line: `- TIME | `FILE` | MARK | NOTE`

- **MARK**: the first 12 signs of the SHA-1 of the file's bytes. What was shown is never written over: a changed file needs a new name. If mark and file differ, say so in place of showing it as the thing they saw.
- **NOTE**: for the patron, in plain words: what it is, where it stands in the film, what is still rough. It may hold `|`, so split a line three times at most.

**Which piece a file belongs to** follows from its place: `OUTPUT/AREA/PIECE/...` belongs to `AREA/PIECE`, `OUTPUT/AREA/file` to `AREA`, anything else to `film`.

**A choice.** Files whose notes begin with `Option 1:`, `Option 2:` and so on, sent for the same piece on the same day with no answer between them, are one question: which of these? The word or two after the colon are the option's name. The patron's answer goes into [the notes](notes.md).

**Waiting** for the patron: the options of every choice that is still open, and every other file of this list that none of these has taken off:

- **A verdict** on the file.
- **A heart** on the file as it was shown: the same mark.
- **A note on the file**, written since it was shown. A frame they drew on is not one, unless the drawing was the answer. A note that was taken back is not one.
- **An answer to a choice** it was an option of: the files the note names, and the options the shot had at that time (old notes name none).
- **A later showing** of the same kind (film, picture, sound) and the same shot, or of the same work where it is of no shot, half an hour or more after. A work is the folder and the name up to the first number: `tilt-2` takes the place of `tilt-1`.
- Another file under its **option number**, on the same day.

A file belongs to a **shot** of `vision/timeline.json` (without that page: a piece of an area) if it lies in one of the shot's places, or else if the note names the shot.

A choice is **open** until the timeline names one of its options as picked, a note answers it (`Picked options`, `None of the N`, `Judged`, `About`), each option has a verdict, or something of the shot that was shown later has been judged.

The cases in `cases/waiting/` show each of these.
