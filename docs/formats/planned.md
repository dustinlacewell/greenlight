# Planned events

`cache/greenlight/director/planned.json`: what the director is to be told at a time, once or again and again. The page "Director" and `greenlight plan` both write it, one at a time and whole ([how](page-heads.md)). It belongs to one computer.

```json
{"events": [
 {"id": "p-8be21d33", "title": "The night's renders", "words": "Open what came in and tell the patron the best.",
  "when": {"every": "day", "at": "09:00"}, "from": 1804000000000,
  "last": {"at": 1804060800000, "how": "done"}}
]}
```

| key | what stands there |
|---|---|
| `when` | `{"every": "once", "on": "2027-03-02", "at": "14:00"}`, `{"every": "hour", "minute": 15}`, `{"every": "day", "at": "09:00"}` or `{"every": "week", "days": [1, 4], "at": "09:00"}`. Monday is 1. |
| `from` | epoch milliseconds. Only times after it count. Each run sets it anew, and so do a new time and the end of a pause. |
| `paused` | `true`, or missing |
| `last` | `at` in epoch milliseconds. `how`: `handed` (the end of that turn was not seen, or not yet), `done` (that turn has ended), `again` (it broke off and comes once more, `why` says more) or `failed` (it broke off for good). `late`: it was missed and came later. |
| `again` | epoch milliseconds: its turn broke off, and it is handed over once more then, before any other time. Missing: nothing broke off, or it was tried again. |
| `tried` | `true`: it was tried again already for a reason that is not the limit. A new time clears both. |

- **The time** is that of this computer's clock. 09:00 stays 09:00 when summer time begins. A time the clocks jump over comes that much later; one that comes twice counts once. Every hour is every true hour.
- **Who hands it out:** the director's own program. A production has one, however many sites it has. It writes the run down first, under the lock, then hands the words over: so each run is handed out once. If the program falls at that very moment, that run is lost.
- **Missed** while the program was off: handed over once when it is back, however many times it was due. What was missed during a pause is not made up for.
- **A turn that broke off** at the limit of the plan: the event comes again a minute after the reset, however often that is needed; it never fails there. Where Claude does not say when the reset is, [the last numbers](allowance.md) do, and without them it is tried every half hour. After any other break it comes again once, after five minutes; then it is `failed`. The other times of the event wait until then.
- **An event that is over** stays for a week, then it goes.
- **Who plans:** the patron and the director. `greenlight plan` refuses a maker of the site's director where it can tell: the call comes out of the director's session, and [the director's steps](directors-steps.md) hold no such call that still runs.
- **For readers:** leave an event you cannot read where it is. Never take a page you cannot read for an empty one.

The hour check (`director.hour` in [the settings](../greenlight-json.md)) is shown beside these events and does not stand here.

`GET /api/director/at-work` gives the page the makers, what runs and what is planned (`site/shared/at-work.ts`). A maker has the departments of its job only where two things agree: its brief names one job (`greenlight begin JOB`), and [the list](begun.md) says that this job began after the maker was started. Where the step that started it is not known any more, its first words are read from what Claude Code keeps of it, and any line of that job in the list counts. Else it is a helper.
