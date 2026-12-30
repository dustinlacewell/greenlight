# Pace

`departments/production/open/pace.md`: how much of the week's budget is used, one row each time somebody looks. Written by `greenlight pace`, with [what the site last heard of the plan](allowance.md), or by `greenlight pace NUMBER` where the site does not know it.

```markdown
| when | used | line | what follows |
|---|---|---|---|
| 2027-03-02 14:00 | 41 % | 44 % | on the line |
```

`line` is where the use should stand at that moment: a straight way from `week.from` (0) per cent at `week.starts` to `week.aim` per cent at `week.ends` ([greenlight.json](../greenlight-json.md)). Without those two times, or when that week is over, the line runs from 0 to `week.aim` over the week the plan itself counts. What follows: `over: begin nothing new, finish what runs`, `under: begin the next thing that is wanted anyway`, or `on the line`. When the five hours that run now are used to 80 % and will be full before their reset, that goes first: `the five hours run out: begin nothing new until 19:40`.
