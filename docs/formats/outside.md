# A director from outside

The page "Director" can belong to an agent that is not Claude Code and that this site cannot start: it runs in a program of its own, has a shell on this computer, and can only ask. It is an account: Settings, Accounts, "Add account", "A director from outside". It has a name and, if you want, the file of its journal; it has no login, no model and no plan that the site could show, and no limit ever moves the talk to it by itself.

Everything that reaches the director reaches it: your words, the hour, planned events, what you did on other pages. It answers with `greenlight talk`.

```
greenlight talk start [PART]                                  the handover, in parts; the last one gives the word
greenlight talk next --word WORD [--got N] [--wait SECONDS]   what waits; 75 seconds without --wait, 210 at most
greenlight talk say --word WORD [--got N] [--last] ["..."]    a message on the page; without words it is read from what is piped in
```

`greenlight` must be the one written in TypeScript (`node command/main.ts`); the Python does not know `talk`.

## The files

In `cache/greenlight/director/`, of one computer; none of them is part of the production. Times are epoch milliseconds.

| file | who writes it | what stands there |
|---|---|---|
| `account.json` | site | the account in use; `outside: {name, journal?}` with one from outside |
| `outside/mail.jsonl` | site | a line for each thing that waits: `{"n": 17, "at": …, "words": "…", "stop": true, "by": "patron", "on": {…}, "pictures": […]}`; `stop`: you pressed Stop; `by`: missing where the site speaks; `on`, `pictures`: what your words point at and bring, also told in `words` |
| `outside/said.jsonl` | command | a line for each message: `{"id": "o-…", "at": …, "words": "…", "last": true}`; `last`: the turn is over |
| `outside/sign.json` | command | `{"at", "out", "got", "idle", "quiet"?, "sent"?}`: when it was last heard from, the last number handed out, the last it named, whether it has nothing in hand, since when it asked and got nothing, whether it was told to end |
| `outside/word.json` | command | `{"word", "until"}` |
| `outside/handover.md` | site | what it has to know, whole; renewed each minute where a page changed |
| `outside/handover.json` | command | the parts being handed out, so a page that changes between two of them moves nothing |
| `outside/read.json` | site | `{"at", "makers"}`: how many bytes of `said.jsonl` are read, and how many work for it |

- **For readers:** a line that is not whole is left out, a broken page counts as none.
- **`outside/asked.json`**, `{"at"}`: when its bridge last asked for notes; the site writes it.
- **The folder is emptied** when the talk moves to one from outside: mail for another is not for it. The numbers go on and never fall.

## What holds

- **Nothing is lost.** Mail is handed out again with every `next` until a call names it with `--got`. A number that was never handed out names nothing. A call that breaks off half way costs nothing.
- **The word.** `next` and `say` ask for it. It holds four hours. Without it, or with an old one, nothing is done and the first part of the handover comes instead: an agent whose memory was cut learns there all it needs. A part has 28,000 signs at most and ends between two pages where that goes.
- **A turn** begins when something is handed out or it speaks, and ends with `say --last`, or with a `next` when all is named. What came from [the inbox](inbox.md) counts as done then.
- **Waiting costs.** Each call costs such an agent a turn with its whole memory. After a quarter of an hour with nothing, `next` tells it once to end its work until its own routine or a word of yours brings it back. While makers work for it, it is not told so.
- **Away:** told to end, or not heard from for ten minutes. A sign of life is each call of `greenlight talk`, each answer to or question for notes through [the bridge](#a-bridge), and each line of its journal; `GET /latest` is none, for a bridge may let anybody ask that. The page says so, and since when; your words wait in the mailbox.
- **Pictures** stand in a message by their path, as in [the talk](directors-talk.md). A message that names one that is not there is refused.
- **Stop** cannot reach into it. It is a line in the mailbox, and the next answer of `next` or `say` says it.

## A bridge

A program on this computer can carry words for such a director and look for new ones without a turn of it. The site answers it at `/api/outside`:

| call | answer |
|---|---|
| `GET /latest` | `{"latest": 13}`: the number of the newest thing for the director; its own messages have none. While words of the owner wait, also `"waits": {"count": 2, "since", "after": 11}` |
| `GET /notes?after=12&limit=50` | `{"notes": [{"id", "at", "by", "text", "about"?, "file"?, "second"?, "attachments"?}], "more": false}`, the oldest first, 200 at most; paths are whole |
| `POST /messages` with `{"text", "files", "reply_to"}` | `{"id"}`: the same deed as `greenlight talk say` |

- **The numbers** are those of `--got`. `/latest` changes nothing; `/notes` says that the director is awake, and nothing more. `reply_to` says that everything up to that number was read, and ends the turn if nothing newer waits. A message without it leaves the turn as it is.
- **`waits`** is for the bridge to say beneath the answer of each call it carries, as `greenlight` does for a maker: so a director who is deep in work or waits for its makers sees that somebody speaks to it. It holds until the words are named as read.
- **Files** that the text does not name are added below it. A picture, a film or a sound from outside of the production is copied into the marks folder; any other file from there is refused, and so is one that does not exist.
- **While Claude Code directs**, the first two answer and a message is refused.
- **No login**, so nobody passes but a program on this computer: refused are a line from another machine, another `Host` than 127.0.0.1 or localhost with the site's port, any header of a proxy, any `Origin`, any browser, a message that is not `application/json`, and every call where the site has a password. A refusal is `{"error": "one sentence"}` with 400 or 403.

## Its journal

The account can name a file in which the program of that director notes each of its calls. The site follows it and shows each call as a step, like those of Claude Code ([the steps](directors-steps.md)).

```json
{"at":"2027-03-02T14:06:00.000Z","phase":"start","id":"5f0c","tool":"run_command","summary":"git status"}
{"at":"2027-03-02T14:06:00.063Z","phase":"end","id":"5f0c","ok":true,"ms":63}
```

- `summary`: the command, the file or the search, 400 signs at most. `ok` is about the call: a command that failed or still runs is `ok`, too. `error` stands beside `ok: false`.
- **Tools** the page knows by name: `run_command`, `read_file`, `write_file`, `edit_file`, `find_files`, `search_text`, `read_command`, `stop_command`, and those of Claude Code. Another one is shown under its own name.
- **Not shown:** `greenlight talk`, `read_notes`, `post_message`, and what was noted before the site began to listen.
- **After the last words** of a turn a new step means that it goes on: the page shows work until two minutes after the last one. `read_command` alone begins none.
- **A start without an end** counts as over when another one begins ten minutes later.
- The file may be missing, be cut or be begun anew, and the account can be given another one at any time, also while it directs. **It is never copied:** a command can hold something private. A step is masked like any other, and the last word of a summary that was cut is left out.

## Its makers

Its program does not tell who works for it. A maker is known by its calls in the journal: `greenlight begin JOB …`, or `GREENLIGHT_ME=JOB` in the command itself. A call without a name, such as reading a file, is counted to the maker at work whose job a file or folder in it is called after, like `cache/crane-wind/still.png`; where two are named, or none, it is the director's. So let each maker work in folders that bear the name of its job.

- **From its first command on** it stands in the panel under the departments [it began with](begun.md), with what it did last. Pressed, it opens with its steps.
- **Until** it hands in, [sleeps](feed.md), or was not heard for fifteen minutes. Its next command brings it back.
- **Its steps** are no steps of the director, and the director rests while only its makers work.
- **Stop** on a maker is a line in the mailbox: the director stops it.
- When the site starts anew, the makers are read from the end of the journal.

## The change

Only one directs. Who leaves ends its turn first; one from outside that is away, or does not end within the time every change has, is not waited for. The session of Claude Code stays where it is and is taken up when the talk comes back to it, with what was said meanwhile.
