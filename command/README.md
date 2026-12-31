# How a command is written

`main.ts` finds the production and hands it to one file of `commands/`. `node command/main.ts board` runs it. The Python in `src/` says what each command does, until the last one is here; then it goes. `begin` is gone from it already: `src/greenlight/commands/_moved.py` hands its words to `main.ts`.

## One command

`commands/NAME.ts` exports it: `export default command({ about, takes, run })`. There is nothing to register: the name and its first sentence stand in `list.ts` already, and the file makes it work. `commands/new.ts` is a good one to begin from, `commands/clock.ts` one that only reads.

- `about`: the Python docstring below its first line. `takes`: what stands behind the name, declared with `args.ts` (`word`, `maybe`, `some`, `any`, `flag`, `option`, `options`, `pair`; read as `oneOf(...)`, `number`, `whole`; `inWays` for a command that does several things). `throw new Misused(...)` for a use that `takes` cannot refuse.
- `run(desk, args, behind)`: `desk` is everything outside: the `production`, `now()`, `env`, `folder`, `say`, `warn`, `run` for other programs, `pause` for a command that waits. Never `new Date()`, `console`, `process` or `spawn` in a command, or no test can hold them. Gives nothing for 0, or 1 for a no. `throw new Refused(sentence)` prints it and leaves with 1.
- `commandAnywhere` for one that works without a production. `takesACommand: true`: what stands behind `--` comes as `behind`.
- From the top down: the recipe first, its steps below. A rule on plain data goes to `core/rules/`, the shape of a page to `core/formats/`; the sentences stay here. No command imports another; what two share is a file beside this page. Look there and in `core/` before you write anything: nearly every rule of the Python is in `core/` by now, and `site/test/core/same-rules.test.ts` holds it to the Python.
- Paths are names from the top with slashes (`p.pages.board`, `wayOf(p, area)`). `page(p, name)` reads one, `at(p, name)` is its place on the disk. What somebody typed goes through `fileNamed(p, typed, folder)`.
- Writing: `changePage` for a page, `appendLine` for one more line, `writeWhole` for a new file. All `await`ed, or the command ends before it wrote.

Shared here: `feeds.ts`, `hand-ins.ts` (with `account`), `unready.ts`, `open-lines.ts` (with `close`), `waiting.ts` (shots, hearts, verdicts), `begun.ts`, `week.ts`, `jobs.ts`, `also.ts`, `difference.ts`, `searched.ts` (the search of `find`), `find-index.ts`, `handing.ts` and `materials.ts` (what `begin` hands over), `forms.ts`, `programs.ts`, `laid.ts` (new pages), `who-plans.ts`, `kits.ts`, `taking.ts` (lays down what is foreign), `shelf.ts` (what peers may read of us), `peers.ts` (what we read of them), `of-this-film.ts` (its names), `outside.ts` (the files of a director from outside), `video/`.

## How it is proved

1. `site/tools/both/NAME.ts`: the calls, also the wrong ones, a page with `\r\n`, one that is missing, one that is broken, words outside of English. Then in `site/`: `node tools/both.ts test/invented NAME`, and with a real production in place of `test/invented` (it is only read; `--in FOLDER` says where the copies go, and they are removed at the end). `before` lays pages into both copies; `wanted` names a difference and its reason. No other difference is left.
2. `site/test/command/NAME.test.ts`, with `studio.ts`: what must hold when the Python is gone.
3. In `site/`: `npx tsc --noEmit -p .` and `npx vitest run`.

`both.ts` stops the clock with `GREENLIGHT_NOW`, which both commands read. A shell that names a production in `GREENLIGHT_PRODUCTION` hits that one: take it out before you try something by hand.

## Traps

- Text: use `strip`, `words`, `flat`, `first`, `byName`, `byPath` of `core/formats/text.ts` and `pattern` of `patterns.ts`. JavaScript's `\w` and `\b` know only English, its `$` and `.` are not Python's, `sort()` and `length` count halves of an emoji. `replace(old, by)` reads `$&` in `by`: give a function.
- Files are sorted by `byPath` (folder by folder, large and small letters alike), names by `byName`. `matching` gives them so.
- Numbers: `fixed(x, 1)`, never `toFixed`: Python rounds a half to the even one. `12.0` in JSON is `12` here; that is wanted.
- JSON: `jsonText` has Python's blanks, `ascii` and `indent`. An object puts names that are numbers first; a `Map` keeps their order.
- Times: `clockText`, `when`, `minutesBetween`. Python counts by the wall clock over a change of summer time, we count real time.
- An empty line of a head, a cell or a field is not there: `undefined` here, `''` there. `??` and `||` differ.
- `print(*lines, sep='\n')` with no lines still prints an empty one: `say(lines.join('\n'))`.
- Never `process.exit`: on Windows a pipe loses what was said last. Set the code by giving it back.
- `now()` stands still in `both.ts` and in the tests: who waits counts the seconds it paused.
- Exit code 2 and the help page are ours and not those of argparse: `both.ts` knows it.
- `mtime` is in seconds, `getTime()` in milliseconds. `both.ts` gives every page written in a run the time of its clock.
- Types only: no `enum`, no `constructor(private x)`; imports end in `.ts`; a type is imported with `type`.
