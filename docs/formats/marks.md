# Marks

A frame the patron drew on, or a picture they sent. They lie in `vision/marks/ABOUT/`, where ABOUT is the note's name with `/` turned into `-`: `vision/marks/harbour-first-boat/`.

**A frame they drew on** is two files with the same name, `DAY-TIME-at-SECONDSs-CODE`. A still picture has no `-at-..s`.

- `2027-03-02-1409-at-12s-wqgfhh.png`: the frame with the drawing on it, ready to look at
- `2027-03-02-1409-at-12s-wqgfhh.json`: the same in numbers

```json
{
 "file": "studio/output/harbour/first-boat/tilt-2.mp4",
 "second": 12.4,
 "words": "What is this?",
 "strokes": [[[0.6872, 0.0441], [0.6826, 0.0488], [0.6638, 0.0582]]]
}
```

- `file`: what they drew on. `second`: missing for a still picture. `words`: may be empty.
- `strokes`: lines, each a list of points `[x, y]`, 0 to 1 from the left and from the top.

**A picture they sent** is one file with `-picture-` in its name: `2027-03-02-1404-picture-k3f9aa.jpg`.

Every mark is named by a line in [the notes](notes.md) or in [a verdict](verdicts.md). The picture is written first and the line last, so that a line never names what is not there. Written by the site; named to makers by `greenlight begin`.
