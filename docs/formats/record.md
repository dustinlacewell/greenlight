# The record

`record/DAY/HHMM-TITLE.md`: each talk between the director and a maker, word for word, one page for each maker. `record/index.json`: the list. Written by `greenlight record` from the session files named under `talks` in `greenlight.json`; nothing is written by hand.

```markdown
---
what: the whole talk between the director and a maker: Sound of the falling boat
state: raw
basis: recorded
from: written by greenlight record, word for word
---
# Sound of the falling boat

## 14:10 The director

Run `greenlight begin boat-sound harbour/first-boat sound` first. ...

## 14:52 The maker

The mix lies in studio/output/harbour/first-boat/sound-1.wav. ...
```

```json
[
 {
  "page": "2027-03-02/1410-sound-of-the-falling-boat.md",
  "title": "Sound of the falling boat",
  "model": "",
  "start": "2027-03-02 14:10",
  "last": "2027-03-02 14:52",
  "turns": 2,
  "works": ["harbour/first-boat"]
 }
]
```

- `page` is written from the `record` folder. `works`: the pieces and departments named most often in the first message.
- Speakers are `The director` and `The maker`. Headings inside a message are kept, so split only at `## HH:MM The director` and `## HH:MM The maker`.
- **Masked:** addresses become `(an address)`, long codes and keys `(a code)`, the home folder of a user `(home)`. A mask is a net with holes: read a page before you publish it.
