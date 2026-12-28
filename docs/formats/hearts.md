# Hearts

`vision/hearts.json`: what the patron gave a heart. A heart means "this is the right direction, compared with what I have seen so far". It is a compass and not a lock: the piece may still change.

```json
[
 {
  "file": "studio/output/harbour/first-boat/tilt-2.mp4",
  "at": "2027-03-02 14:05",
  "hash": "802425d3c22c",
  "copy": "studio/output/hearts/802425d3c22c.mp4"
 }
]
```

- `file`: the path when they pressed the heart. `at`: when.
- `hash`: the first 12 signs of the SHA-1 of the bytes.
- `copy`: may be missing. A copy of the file as it was, in `OUTPUT/hearts/` (or in `paths.shared_output`), so that it can be seen after the file has changed or gone. `greenlight sweep` never removes one.
- One heart for each `hash`. Taking a heart back removes the entry; the copy may stay.
- Newest last. Written by the site, and by `greenlight verdict ... --heart`.
