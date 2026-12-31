# The director's steps

`cache/greenlight/director/steps.jsonl`: what the director did between two messages. The page "Director" shows it in boxes: one box holds all steps that follow the same message. The file belongs to one computer and is not part of the record; without it the talk loses only its boxes.

One line of JSON for each change of a step. A step has a line when it begins and one when it ends. The last line of an `id` holds.

```json
{"id":"toolu_01AbC","after":"m-8be21d3305aa","at":"2027-03-02 14:06","began":1803996360000,"kind":"command","words":"Runs a command: List the quay","asked":"ls quay"}
{"id":"toolu_01AbC","after":"m-8be21d3305aa","at":"2027-03-02 14:06","began":1803996360000,"kind":"command","words":"Runs a command: List the quay","asked":"ls quay","said":"gull.png","took":1500}
```

| key | what stands there |
|---|---|
| `after` | the last message of [the talk](directors-talk.md) when the step began. Missing: nothing had been said yet. |
| `began`, `took` | epoch milliseconds, and milliseconds. Without `took` it still runs. |
| `kind` | `command`, `read`, `write`, `look` (a search through files), `maker`, `web`, `other` |
| `words` | one plain line |
| `bare` | `true` for a command that came without words for what it is for; missing otherwise |
| `wrong` | `true`: it ended with an error |
| `by` | the job of [the maker](outside.md#its-makers) whose step it is, under a director from outside. It has no `after`, and stands in the window of that maker, not in the talk. |
| `beside` | `true`: the director did not wait for its end, it went on in the background |
| `asked` | the command, the change to a file, or a maker's order: 20,000 signs at most |
| `said` | what came back: 8,000 signs at most, the beginning and the end |

- **Masked:** what looks like a key becomes `(a code)`, and signs that hide something are written out, before a line is kept or sent. A mask is a net with holes.
- **The page gets** every key but the last two. It fetches those when a step is opened: `GET /api/director/steps/ID`.
- **Pictures** that came back stand in `said` as a line `(a picture)` each. The picture itself is not kept here: `GET /api/director/steps/ID/pictures/0` reads the first of them out of the record that Claude Code keeps of the talk, and `…/agents/AGENT/steps/ID/pictures/0` out of an agent's.
- **Cut** to the newest 5,000 steps each time the director's program starts. A step that program left open is closed then.
- **A director from outside** has steps from [its journal](outside.md#its-journal): there `asked` is what the journal says of the call, `said` only the reason why it failed, and the `id` begins with `j-`.
- The steps of makers are not kept, but for those with `by`. An answer that is only `[quiet]` ends no box.
