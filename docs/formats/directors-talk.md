# The director's talk

`record/director.jsonl`: everything the patron and the director said to each other on the site's page "Director". One line of JSON for each message, oldest first. Lines are only ever added, each in one write. A director that begins anew reads the end of it.

```json
{"id":"m-4f0c1b7a92de","at":"2027-03-02 14:05","who":"patron","words":"The gull is too clean.","on":{"thing":"harbour/first-boat","file":"studio/output/harbour/first-boat/tilt-2.mp4","second":12.4}}
{"id":"m-8be21d3305aa","at":"2027-03-02 14:06","who":"director","words":"Yes. I send it back to matter. You see the next one at 15:00."}
{"id":"m-c07714d2e9f1","at":"2027-03-02 14:06","who":"director","kind":"question","words":"The director wants to run a command: Join the two halves"}
{"id":"m-19aa5e60b3c8","at":"2027-03-02 14:07","who":"patron","kind":"answer","to":"m-c07714d2e9f1","yes":true,"words":"Yes"}
{"id":"m-e3d09c418f27","at":"2027-03-02 18:30","who":"site","words":"A new director has begun. It reads the pages of the film and this talk first."}
```

| key | what stands there |
|---|---|
| `id` | `m-` and 12 signs. It names the message for good, also in the address `/director#ID`. |
| `at` | when it was written, as in [the page heads](page-heads.md) |
| `who` | `patron`, `director`, or `site`: what the site itself says of the talk |
| `words` | as they were typed, with line breaks. The director writes simple Markdown, and shows pictures, films and sounds in it (below). |
| `kind` | missing for plain words. `question`: the director asks whether it may do something. `answer`: the yes or no to it. |
| `to` | of an answer: the question it belongs to. Of a message: the one it replies to; `words` then begins with what is quoted from it, each line after a `> `, an empty line, and then the reply. |
| `yes` | only of an answer: which it was. Where they chose not to be asked again, `words` says for what. |
| `pictures` | pictures the patron sent with it: their paths, in the folder of [the marks](marks.md) |
| `on` | what the patron points at: `thing` (as in [the notes](notes.md)), `file`, `second`. Each may be missing. |

**What a message shows.**

```
![what one sees](studio/output/harbour/first-boat/tilt-2.mp4#t=12.4)
```

This is a picture, a film or a sound of the production, by its path from the top. The words in the brackets stand beneath it and may be missing; `#t=` is the second a film begins at. Lines that follow one another are one group, up to 24 in a message. A line of nothing but paths in back quotes is read the same way, and a path inside a sentence is shown at the foot of the message. Addresses outside the production stay words.

- **For readers:** the order of the lines is the order of the talk; `at` has no seconds. Skip a line that is not JSON: a computer that lost its power leaves half of one. Keep keys you don't know.
- **A question without an answer** was never decided: the director or its program stopped before. It is not open any more once the director's program has started again.
- **What was asked in full** is not kept here but for a while in [the steps](directors-steps.md); here stands only its one sentence: a command may hold something private.
- **Masked:** what looks like a key or a password in the words of the director or the site becomes `(a code)`. A mask is a net with holes.
- Written by the director's own program alone, before the words are handed to the director or shown on the page.

These files in `cache/greenlight/director/` belong to one computer and are not part of the talk: `session.json` names the session to go on with (and, while one from outside directs, our own session that is taken up after it: `lent`), `host.json` says which program the director runs in and from which folder, `host.log` is what that program had to say, [`inbox.json`](inbox.md) what wakes the director, `hour.json` when the last hour began (`director.hour` in [the settings](../greenlight-json.md)), `compact-at.json` at how many tokens the patron wants the director's memory to be made shorter by itself, `model.json` which model and effort the patron chose (`chosen`) and which the session was last set to (`ran`), `models.json` which ones Claude Code told of how long a talk each of them holds, `accounts.json` the names and folders of the Claude Code accounts and the names of [directors from outside](outside.md), `account.json` the one in use (missing: the login Claude Code finds by itself), `outside/` what the site and a director from outside write to each other, and `steps.jsonl` [what the director did](directors-steps.md) between two messages. What the site tells the director at the hour does not stand in the talk, and neither does an answer that is only `[quiet]`.
