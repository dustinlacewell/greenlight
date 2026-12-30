# The allowance

`cache/greenlight/allowance.json`: how much of the plan's tokens is used, as the site last heard it from Claude Code. It belongs to one computer.

```json
{"at":1804266000000,"week":{"used":41,"resets":1804492800000},"five":{"used":80,"resets":1804272000000}}
```

- `at`: when it was asked for. `resets`: when that number begins again at 0. Both in epoch milliseconds, `used` in per cent.
- `five`: the five hours that run now. Missing while none run.
- **Written** by the site with each new answer, whole. It asks when a page wants to show it, and every ten minutes while the director or a maker works.
- **For readers:** older than 20 minutes it says nothing of now, and neither does a number whose `resets` has passed. Without the file all goes on without it.
- **Who reads it:** `greenlight pace` and `greenlight clock`, and the director's program: for the words of the hour, and to wake the director once when the five hours will be used up before their reset and 80 % is used.
