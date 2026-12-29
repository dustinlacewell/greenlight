# Hand-ins

`departments/production/open/hand-ins/DAY-TIME-JOB.json`: one piece, or several that belong together, given to the director with what was learned in making them. Written by `greenlight hand-in`, never changed afterwards. Read by the review gate, `clock` and `sent`.

```json
{
 "job": "boat-fall",
 "at": "2027-03-02 14:05",
 "since": "2027-03-02 11:20",
 "files": [{"path": "studio/output/harbour/first-boat/tilt-2.mp4", "mark": "802425d3c22c"}],
 "lookBack": "studio/departments/production/open/look-backs/boat-fall.md",
 "backMark": "5e46ba3d614a",
 "learned": "We learned that a heavy thing lands on one end, so from now on every fall has two moments.",
 "changed": [{"path": "studio/departments/motion/handbook/a-fall.md", "mark": "dd3e7a7d5e2f", "diff": "@@ -3 +3 @@\n-It lands at once.\n+One end lands first."}],
 "nothingNew": "",
 "won": [{"what": "a hull that lands on one end first", "path": "studio/stock/matter/hull/card.md"}],
 "nothingWon": ""
}
```

- `since`: when the job began, or handed something in the last time. Only what is different since then counts.
- `mark`: the first twelve signs of the SHA-1 of the file's bytes, as in [the sent list](sent-list.md). A piece that was changed afterwards has to be handed in again. The same state of a page counts for one piece of a job only.
- `diff`: the changed lines as git tells them, 6000 signs at most. In a production without git it is empty, and the clock of the file says whether it was changed.
- `nothingNew`, `nothingWon`: the reason, when there was nothing to change or nothing won.
- A reader accepts seconds in `at`, and a page in `changed` without a mark.
- It is between the maker and the director. No page for the patron shows it.
