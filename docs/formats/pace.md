# Pace

`departments/production/open/pace.md`: how much of the week's budget is used, one row each time somebody looks. Written by `greenlight pace NUMBER`.

```markdown
| when | used | line | what follows |
|---|---|---|---|
| 2027-03-02 14:00 | 41 % | 44 % | on the line |
```

`line` is where the use should stand at that moment: a straight way from `week.from` (0) per cent at `week.starts` to `week.aim` per cent at `week.ends` ([greenlight.json](../greenlight-json.md)). What follows: `over: begin nothing new, finish what runs`, `under: begin the next thing that is wanted anyway`, or `on the line`.
