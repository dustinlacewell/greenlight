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
| `last` | `at` in epoch milliseconds: when it was handed out. `due`: the time it was due. `how`: `handed` (the end of that turn was not seen, or not yet), `done` (that turn has ended), `again` (it broke off and comes once more, `why` says more) or `failed` (it broke off too often). `late`: it was missed and came later. |
| `again` | epoch milliseconds, written before [the inbox](inbox.md): it is handed over once more then, before any other time. |

- **The time** is that of this computer's clock. 09:00 stays 09:00 when summer time begins. A time the clocks jump over comes that much later; one that comes twice counts once. Every hour is every true hour.
- **Who hands it out:** the director's own program. A production has one, however many sites it has. A run goes into [the inbox](inbox.md) first and is then written down here, so none is lost and none comes twice.
- **Missed** while the program was off: handed over once when it is back, however many times it was due. What was missed during a pause is not made up for.
- **A turn that broke off:** the run waits in [the inbox](inbox.md) and comes again by its rules. The other times of the event wait until it is over. Dropping or pausing the event takes a waiting run away.
- **An event that is over** stays for a week, then it goes.
- **Who plans:** the patron and the director. `greenlight plan` refuses a maker of the site's director where it can tell: the call comes out of the director's session, and [the director's steps](directors-steps.md) hold no such call that still runs.
- **For readers:** leave an event you cannot read where it is. Never take a page you cannot read for an empty one.

The hour check (`director.hour` in [the settings](../greenlight-json.md)) is shown beside these events and does not stand here.

`GET /api/director/at-work` gives the page the makers, what runs and what is planned (`site/shared/at-work.ts`). A maker has the departments of its job only where two things agree: its brief names one job (`greenlight begin JOB`), and [the list](begun.md) says that this job began after the maker was started. Where the step that started it is not known any more, its first words are read from what Claude Code keeps of it, and any line of that job in the list counts. Else it is a helper.

`GET /api/director/agents` gives the agents of the director's present talk, those at work and up to twelve that ended in the last day; `/agents/ID` gives one with its brief, its model, the size of its memory and what it did and said (`site/shared/agent.ts`). All of it is read from the record Claude Code keeps of each agent beside the talk; of a long one only the end. Greenlight writes nothing there.
