# How a command is written

`main.ts` finds the production and hands it to one file of `commands/`. `node command/main.ts board` runs it.

## One command

`commands/NAME.ts` exports it: `export default command({ about, takes, run })`. Its name and the first sentence of its help page stand in `list.ts`. `commands/new.ts` is a good one to begin from, `commands/clock.ts` one that only reads.

- `about`: its help page below that first sentence. `takes`: what stands behind the name, declared with `args.ts` (`word`, `maybe`, `some`, `any`, `flag`, `option`, `options`, `pair`; read as `oneOf(...)`, `number`, `whole`; `inWays` for a command that does several things). `throw new Misused(...)` for a use that `takes` cannot refuse.
- `run(desk, args, behind)`: `desk` is everything outside: the `production`, `now()`, `env`, `folder`, `say`, `warn`, `run` for other programs, `pause` for a command that waits. Never `new Date()`, `console`, `process` or `spawn` in a command, or no test can hold them. Gives nothing for 0, or 1 for a no. `throw new Refused(sentence)` prints it and leaves with 1.
- `commandAnywhere` for one that works without a production. `takesACommand: true`: what stands behind `--` comes as `behind`.
- From the top down: the recipe first, its steps below. A rule on plain data goes to `core/rules/`, the shape of a page to `core/formats/`; the sentences stay here. No command imports another; what two share is a file beside this page. Look there and in `core/` before you write anything.
- Paths are names from the top with slashes (`p.pages.board`, `wayOf(p, area)`). `page(p, name)` reads one, `at(p, name)` is its place on the disk. What somebody typed goes through `fileNamed(p, typed, folder)`.
- Writing: `changePage` for a page, `appendLine` for one more line, `writeWhole` for a new file. All `await`ed, or the command ends before it wrote.

Shared here: `feeds.ts`, `hand-ins.ts` (with `account`), `unready.ts`, `open-lines.ts` (with `close`), `waiting.ts` (shots, hearts, verdicts), `begun.ts`, `week.ts`, `jobs.ts`, `also.ts`, `difference.ts`, `searched.ts` (the search of `find`), `find-index.ts`, `handing.ts` and `materials.ts` (what `begin` hands over), `forms.ts`, `programs.ts`, `laid.ts` (new pages), `who-plans.ts`, `kits.ts`, `taking.ts` (lays down what is foreign), `shelf.ts` (what peers may read of us), `peers.ts` (what we read of them), `of-this-film.ts` (its names), `outside.ts` (the files of a director from outside), `video/`.

## How it is proved

`site/test/command/NAME.test.ts` calls the command as an agent does: with `studio.ts` on a copy of the invented production, where the clock stands still, or with `fresh.ts` on what `init` lays down, with the true clock. Try the wrong calls, too, a page with `\r\n`, one that is missing, one that is broken, and words outside of English. `life.test.ts` leads one piece through all commands. `site/test/core/recorded/` keeps what every reader makes of the invented pages: where a change is meant, `-u` writes it anew, and its difference is read.

Then in `site/`: `npx tsc --noEmit -p .` and `npx vitest run`.

A shell that names a production in `GREENLIGHT_PRODUCTION` hits that one: take it out before you try something by hand. `GREENLIGHT_NOW=2027-03-02T14:05` stops the clock.

## Traps

- Text: use `strip`, `words`, `flat`, `first`, `byName`, `byPath` of `core/formats/text.ts` and `pattern` of `patterns.ts`. JavaScript's `\w` and `\b` know only English, `sort()` and `length` count halves of an emoji. `replace(old, by)` reads `$&` in `by`: give a function.
- Files are sorted by `byPath` (folder by folder, large and small letters alike), names by `byName`. `matching` gives them so.
- Numbers: `fixed(x, 1)`, never `toFixed`: a half goes to the even one.
- JSON: `jsonText` prints every page alike, with a blank after `,` and `:`; it takes `ascii` and `indent`. An object puts names that are numbers first; a `Map` keeps their order.
- Times: `clockText`, `when`, `minutesBetween`.
- An empty line of a head, a cell or a field is not there: `undefined`, and not `''`.
- Never `process.exit`: on Windows a pipe loses what was said last. Set the code by giving it back.
- `now()` stands still in the tests: who waits counts the seconds it paused.
- `mtime` is in seconds, `getTime()` in milliseconds.
- Types only: no `enum`, no `constructor(private x)`; imports end in `.ts`; a type is imported with `type`.
