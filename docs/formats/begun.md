# Begun

`departments/production/open/begun.md`: one line for each maker who was handed the vision, the place and the department by `greenlight begin`. Newest last; lines are only added. The review gate stays shut for a job without a line here.

What the maker is handed:

- **Whole:** the pages in `read_whole`, the piece's own page, the patron's verdicts and notes on that place, what was won, the master the piece works on, the card of each department, the rules of the house, open requests, and how to hand in.
- **As a list:** the materials for this task. For each department about a dozen of its pages and programs, and the best section of its journal and of its page in this film; then stock parts, masters and elements; then known faults. Each line is `PATH:LINE` and one sentence on what it is. A list with nothing in it says so: that is a gap.

The materials are found by the search of `greenlight find`. It is asked with the name of the job, what [the board](board.md) says the job hands over, what the piece's page says it is, and the words behind `--for`. A stock part that programs of this place or its area already call comes further up: nobody writes into an order which tools a job needs.

A handover for one department has at most 26,000 signs; each department more adds 6,000. Whole at any length stand the pages named in `read_whole`, what the patron said on that very place, the cards of the departments and the rules of the house. What another maker asks, what got better and what a page is are one line each, with the place where the rest stands. Where the rest does not fit, the longest texts are cut at a section, and the line at the cut says where the rest stands.

```markdown
---
what: who read the vision, the place and the department before a job
state: raw
basis: checked
from: written by greenlight begin
---
# Begun

- 2027-03-02 14:10 | boat-sound | harbour/first-boat | sound
- 2027-03-02 14:12 | faster-mud | - | rendering optimization
```

A line: `- TIME | JOB | PLACE | DEPARTMENTS`, the departments divided by spaces.

The same file format, with a sentence in place of the last two parts, holds **the wants** in `vision/wants.md`: what a maker would like to do that nobody ordered. `[x]` means the director signed it, and it goes into the work.

```markdown
- [ ] 2027-03-02 14:15 | faster-mud | I want the mud to keep every footprint until the end of the film.
- [x] 2027-03-02 14:16 | boat-sound | I want you to hear the harbour breathe out before anything moves.
```
