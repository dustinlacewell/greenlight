# Room talk

`areas/AREA/PIECE/room/talk.md`: where all departments make one piece together. A whole area may have a room too (`areas/AREA/room/talk.md`), and so may a folder below a piece. Everybody hears everything. Written by `greenlight room`, only by adding at the end.

```markdown
# 2027-03-02

**14:20 sound:** The harbour breathes out first: six seconds of falling air, very low, before a single thing moves. Then the rope.

**14:21 light:** sound: give me those six seconds. One lamp goes out for each of them.

**14:24 director:** light: yes. all: the boat may not move before the last lamp. First sheet by 14:50.

**14:49 motion:** studio/output/harbour/first-boat/first-sheet.png Weakest: the mast bends.
```

- **A turn** is one paragraph: `**HH:MM WHO:** WORDS`. Turns are divided by an empty line. WORDS has no line breaks. An empty line and a turn are written in one go, so two who speak at once do not mix.
- **By hand** a turn may also be headed `## WHO, HH:MM` or `**WHO, 1:36 AM.**`. The site reads these; `hear` and `shown` know only the command's form.
- **A day** begins with a heading `# DAY`. A talk without one is dated by its file.
- WHO is a department, a job (`light-2` answers to `light`) or `director`.
- **To call somebody** put their name and a colon at the start of a sentence: `light: ...`, `light, sound: ...`, `all: ...`. The director's words are for everybody.
- A path in the words shows something. The newest one of each voice is what it stands for now (`greenlight room PIECE shown`).
- `.heard-WHO` beside the talk holds how many bytes WHO has read. Nobody else reads it, and git ignores it.
