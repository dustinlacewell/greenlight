# Architecture

Greenlight runs a video production made by a team of AI agents, with one person who owns the vision. It gives that team what a studio has: departments with their own craft, one table to talk at, checks that can say no, a memory, and a screening room.

## Three things, kept apart

| | what it is | where it lives | who changes it |
|---|---|---|---|
| **Greenlight** | the software and the shared craft | this repository | everybody, by pull request |
| **a production** | one film: its vision, shots, talks, verdicts, own craft | its own folder or repository, with a `greenlight.json` at the top | the people and agents who make that film |
| **the work** | pictures, sound, renderers, research | wherever the production says | the production |

Greenlight never holds anything that belongs to one film. A production never holds a copy of Greenlight's code.

## The parts

The command is being moved from Python to TypeScript, command by command. `core/` is there, and `command/` with its first commands. Until the last one has moved, the `greenlight` that a production runs is the Python in `src/`, and both write to the same pages.

- `core/` : what the command and the site both know, once, in TypeScript without dependencies. It leans on nothing outside of itself.
  - `formats/` : the pages of a production, read and printed. Text in, plain data out. No files, no clock, no processes.
  - `rules/` : what follows from them: what waits for the owner, what a gate lacks, what a maker may see, what a search finds. Just as pure.
  - `store/` : the disk: a page written whole, a line added, the lock between programs. It knows no rule.
  - `production.ts` : `openProduction(root)` reads `greenlight.json` and turns names (`vision`, `areas`, `departments`) into places, one value that is handed on. `findProduction` finds it as the command does: from the environment or from where one stands, and it refuses when the two disagree.
- `command/` : the command in TypeScript. `main.ts` reads what was typed and hands a production, the clock and a voice to one file of `commands/`. [How one is written](../command/README.md).
- `src/greenlight/` : the same command in Python, without dependencies. It goes when the last command has moved.
  - `core/` : its own rules and formats, held to those of `core/` above by shared cases and by tests that ask both.
  - `production.py`, `disk.py`, `lock.py` : its production and its disk. They understand the locks and the unfinished files of `core/store/`.
  - `commands/` : one file for each command. It reads, calls the core, writes, prints.
  - `video/` : tools for finished pictures and films: join, contact sheet, look over, lay beside, strips.
  - `queue/` : one job at a time on the graphics card, fair order, a frozen copy of the code, a warm start, room for the person at the screen. Optional.
- `template/` : what `greenlight init` lays down for a new production.
- `craft/` : the shared departments. Each has its purpose, handbook, checks and exam. General craft only.
- `site/` : the site where the person watches, judges and reads. TypeScript, on `core/`. It never leans on `command/`, nor `command/` on it; a test holds these borders (`site/test/layers.test.ts`). The tests of all the TypeScript lie in `site/test/`. It reads a production's files and writes only verdicts, notes, answers, hearts, the owner's film (`formats/cut.md`), planned events (`formats/planned.md`) and the talk with the director. The director runs in a program of its own, which the site starts and finds again but never ends: a new start of the site disturbs neither the director nor its makers. An agent that is no Claude Code can direct in its place: it is chosen as an account, and reaches the page through `greenlight talk` (`formats/outside.md`). The agents of [a room](arrangement/deliverables.md) run in a second program of that kind (`site/server/deliver/`), so that their work never fills the director's memory; it writes the log of the place, the briefings, and what was posted at a study into the talk of the room it was made for.
- `docs/` : how the arrangement works, and the file formats.

## Seams

1. **`greenlight.json`** is the only thing the command and the site both read to find their way. Every folder can be moved in it, so an existing production can adopt Greenlight without moving its files.
2. **The files are the interface.** The command and the site never call each other. (The director whom the site runs is an agent like any other: it uses the command, the site does not.) Both read and write the pages described in `docs/formats/`. A format changes there first, then in `core/formats/` and, as long as it is here, in the Python, all in the same commit. The cases in `cases/` are pages with what is to be read from them; both test suites run them, so the two languages cannot drift apart unseen. `site/tools/both.ts` runs a moved command and its Python on two copies of one production and compares every byte. `begin` is only here in TypeScript: the Python hands its words to Node (`src/greenlight/commands/_moved.py`).
3. **Shared craft lies under a production's own craft.** `greenlight begin` and `greenlight find` search the shared handbook of a department together with what this production added. A production writes only into its own layer.
   Craft and film stay apart there, too: a page of a department holds no word of any one film, and what holds for this film alone lies in one page beside its vision, `studio/vision/departments/DEPARTMENT.md`. `begin` lists what is relevant in both. So the craft can go on to the next film, and be offered, as it is.
4. **Craft climbs back.** `greenlight offer PAGE` copies a page of a production into `craft/`, ready for a pull request, after a check that nothing of the film is in it. This is how one production makes the next one better.
5. **Parts travel as a kit.** What Greenlight itself never holds, like renderers and sound makers, goes from hand to hand as a folder with a `kit.json` ([its format](formats/kits.md)). `greenlight take-in KIT` lays it into the stock and the handbooks of a production. Nothing of a kit is run, and nothing is written over.
6. **Peers read each other's shelves.** A production names in `share` what others may read; they find it, and take a copy with the steps of a kit ([peers](formats/peers.md)). What names the film stays in the house, and nobody writes into another's.

## Rules for the code

- No dependencies in `core/`, `command/` and the Python package. Node runs the `.ts` files as they are, without a build. `ffmpeg` is the one outside program of the command, and only `video/` needs it.
- Windows, macOS and Linux. What needs one system says so and steps aside elsewhere.
- Nothing names a film, a person, a drive or an agent's session. Names come from `greenlight.json`.
- A command prints what a tired agent needs, in plain sentences, and leaves with a code other than 0 when it says no.
- A page is written whole or not at all. Two agents may write at the same moment.
