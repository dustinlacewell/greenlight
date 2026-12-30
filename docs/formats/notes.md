# Notes

`vision/notes.md`: what the patron writes that is not a grade on one file: a wish, a thought, a remark on one second of a film, the answer to a choice. Written by the site, newest last. The director answers with `greenlight answer`.

```markdown
---
what: the patron's notes on the film, its areas and its pieces
state: raw
basis: recorded
from: written by the site as they are typed
---
# Notes

- [x] 2027-03-01 18:20 | harbour/quay | Picked option 2 of 2: I like that I don't know how big it is yet -> The fog stays. The lamp comes a second earlier. (2027-03-01 19:05)
- [ ] 2027-03-02 14:06 | harbour/first-boat | @12.4s The gull is too clean [on `studio/output/harbour/first-boat/tilt-2.mp4`]
- [ ] 2027-03-02 14:09 | harbour/first-boat | @12.400s What is this? [on `studio/output/harbour/first-boat/tilt-2.mp4`] {marked studio/vision/marks/harbour-first-boat/2027-03-02-1409-at-12s-wqgfhh.png}
- [ ] 2027-03-02 21:30 | film | Could the whole film be quieter than this?
```

A line: `- [ ] TIME | ABOUT | WORDS`, and once it is answered `- [x] TIME | ABOUT | WORDS -> ANSWER (TIME)`.

- `ABOUT`: `film`, an area, or `AREA/PIECE`. Old productions may use a bare name of a shot.
- `WORDS`, in this order, each part optional but not all of them:
  1. `@12.4s ` the second of the film. Three decimals if a frame was drawn on.
  2. `(0.412,0.700) ` a point on the picture, 0 to 1 from the left and from the top. Without a second: `@(0.412,0.700) `.
  3. what the site says for them, if they chose: `Picked option 2 of 3: `, `Picked options 1 and 3 of 3: `, `None of the 3: `
  4. their own words, on one line
  5. `` [on `FILE`]`` or several files with commas
  6. `{marked PATH}` a frame they drew on, see [marks](marks.md)
  7. `{picture PATH}` a picture they sent, once for each
- `ANSWER`: what came of it, in plain words for the patron. The first ` -> ` after the time and the name divides the words from the answer; the site writes a ` -> ` in their own words as `→`. The time at its end says when the answer came; old answers have none.
- **An answer to a choice** ([the sent list](sent-list.md)) begins with `Picked option`, `Picked options`, `None of the N`, `Judged N options: ` or `About the N options: `, or says `in words, picked nothing` or `with a picture, picked nothing` after `Answered `. It names the files of all the options, however many, not a folder they share. `Took back: LINE` takes such a line back.
- A note that answers an earlier one begins with `Reply to TIME "FIRST WORDS": `, the time and the first words of what it answers. The site shows it beneath that one.
- `[ ]` with no answer waits for the director. `greenlight clock` names it.
