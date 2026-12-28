# Look-backs

`departments/production/open/look-backs/JOB.md`: what a maker learned in a job, one page each. The maker writes it before handing in; the review gate reads it.

```markdown
---
what: look-back on the sound of the falling boat
state: raw
basis: seen
from: boat-sound, 2 March 2027
---
# boat-sound

1. **What happened:** Three mixes sounded like a door. The hull was one blow; a real hull is many small ones, spread over a fifth of a second.
2. **Changed:** A page says so now. changed: `studio/departments/sound/handbook/a-heavy-thing-lands.md`
3. **For others:**
- [ ] motion: the hull should touch the mud with one end first, so that the sound has a reason to be spread
- [x] light: the lamp clicks when it goes on -> let go: it is a gas lamp, it has no switch

We learned that a heavy thing never lands all at once, so from now on every blow we make is many.
```

- **`changed: FILE`** (from the top of the production, from the departments or from the folder above them) names what is different for the next maker: a page, a check, a tool. The gate opens only if at least one named file was really changed since the job began. Several files with commas; back quotes are allowed.
- Nothing to change? A line `Nothing new: ` and at least eight words that say why.
- **A line for others** is `- [ ] DEPARTMENT: what and why`, or several departments with commas. It is shown to the next maker of that department by `greenlight begin`. It is answered as `- [x] ... -> ANSWER`, and the answer begins with `changed: FILE`, `refused: why`, `waits: on whom` or `let go: why it held only once`.
- The last paragraph is one sentence for the patron: "We learned ..., so from now on ..."
