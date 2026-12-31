# Page heads

Every page a production keeps for longer than a day begins with four lines between two lines of three dashes.

```markdown
---
what: how the mud in the harbour is lit, so that a boat of nine metres looks heavy
state: argued
basis: seen
from: the light department, 2 March 2027
---
# Light on wet mud
```

| line | what stands there |
|---|---|
| `what` | One line. It is what others see in lists and find by search, so it names the thing and not the page. |
| `state` | `raw` (written down), `argued` (somebody disagreed and it held) or `signed` (the director or the patron said yes). A word after it is allowed. |
| `basis` | How we know: `seen`, `checked`, `computed`, `recorded`, `argued` or `memory`. Several with commas. |
| `from` | Who wrote it, or which command. |

## Two lines more

The page of a department, `departments/NAME/department.md`, may have a line `was: light, matter`: the names under which it, or what was merged into it, worked before, with commas between. What was begun, said and made under an old name then stands with the department of today. A name that a department has today goes before the same name in a `was`.

The card of a thing in stock, `card.md`, and the page of a department may have a line `stays: drafts, *.wav`: what of that folder [no peer](peers.md) gets to see, or `all of it`.

## For readers

- A key ends at the first colon. The rest of the line is the value, colons included.
- Unknown keys are kept and ignored.
- A page without a head is still a page: show it, use its first heading in place of `what`.
- Lines end with LF. A reader accepts CRLF.
- Text is UTF-8 without a byte order mark. A reader accepts one.

## For writers

- **Whole or not at all.** Write a file beside it (`NAME.PROCESS.THREAD.half`), then move it into place.
- **One at a time.** Before you read a page in order to rewrite it, create `NAME.lock` so that creation fails if it exists, and write into it words that nobody else would write. Remove it only while your words stand in it. The command and the site both keep to this: `change_page` in `disk.py`, `changePage` in `core/store/page.ts`.
- A lock older than 60 seconds belongs to a program that is gone. Who wants to take it away first creates `NAME.lock.clearing` in the same way, looks at the age of the lock once more, removes it, and then removes `NAME.lock.clearing`. One of those that is itself older than 60 seconds is removed too.
- A page that is not there is empty. A page that cannot be read is an error: it is told with its path and stays as it is.
- A page to which only lines are added needs no lock, if each line is written in one call to a file opened for appending and for nothing else. In Python that is `append_line` in `disk.py`: on Windows `O_APPEND` finds the end and writes in two steps, and lines are lost when several write at once.

## Times

`2027-03-02 14:05`, local time, no seconds. A reader also accepts `03-02 14:05` and takes the newest such day that is not in the future.

## Paths

Written from the top of the production, with `/`, in back quotes where the page is Markdown: `` `studio/output/harbour/first-boat/tilt-2.mp4` ``.
