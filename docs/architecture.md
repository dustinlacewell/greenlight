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

- `src/greenlight/` : a Python package without dependencies, and one command, `greenlight`.
  - `core/` : pure functions on plain text and plain data. No files, no clock, no processes. Page heads, passages, search and its order, the word list, verdict grammar, gate rules, queue order.
  - `production.py` : the one place that finds `greenlight.json`, and turns names (`vision`, `areas`, `departments`) into folders. Nobody else builds a path.
  - `commands/` : one file for each command. It reads, calls the core, writes, prints.
  - `video/` : tools for finished pictures and films: join, contact sheet, look over, lay beside, strips.
  - `queue/` : one job at a time on the graphics card, fair order, a frozen copy of the code, a warm start, room for the person at the screen. Optional.
  - `template/` : what `greenlight init` lays down for a new production.
- `craft/` : the shared departments. Each has its purpose, handbook, checks and exam. General craft only.
- `site/` : the site where the person watches, judges and reads. TypeScript. It reads a production's files and writes only verdicts, notes, answers, hearts, the owner's film (`formats/cut.md`), planned events (`formats/planned.md`) and the talk with the director. The director runs in a program of its own, which the site starts and finds again but never ends: a new start of the site disturbs neither the director nor its makers.
- `docs/` : how the arrangement works, and the file formats.

## Seams

1. **`greenlight.json`** is the only thing the command and the site both read to find their way. Every folder can be moved in it, so an existing production can adopt Greenlight without moving its files.
2. **The files are the interface.** The command and the site never call each other. (The director whom the site runs is an agent like any other: it uses the command, the site does not.) Both read and write the pages described in `docs/formats/`. A format changes there first, then on both sides in the same commit. The cases in `cases/` are pages with what is to be read from them; both test suites run them, so the two sides cannot drift apart unseen.
3. **Shared craft lies under a production's own craft.** `greenlight begin` hands a maker the shared handbook of a department first, then what this production added. A production writes only into its own layer.
   Craft and film stay apart there, too: a page of a department holds no word of any one film, and what holds for this film alone lies in one page beside its vision, `studio/vision/departments/DEPARTMENT.md`. `begin` prints both. So the craft can go on to the next film, and be offered, as it is.
4. **Craft climbs back.** `greenlight offer PAGE` copies a page of a production into `craft/`, ready for a pull request, after a check that nothing of the film is in it. This is how one production makes the next one better.
5. **Parts travel as a kit.** What Greenlight itself never holds, like renderers and sound makers, goes from hand to hand as a folder with a `kit.json` ([its format](formats/kits.md)). `greenlight take-in KIT` lays it into the stock and the handbooks of a production. Nothing of a kit is run, and nothing is written over.

## Rules for the code

- Standard library only in the Python package. `ffmpeg` is the one outside program, and only `video/` needs it.
- Windows, macOS and Linux. What needs one system says so and steps aside elsewhere.
- Nothing names a film, a person, a drive or an agent's session. Names come from `greenlight.json`.
- A command prints what a tired agent needs, in plain sentences, and leaves with a code other than 0 when it says no.
- A page is written whole or not at all. Two agents may write at the same moment.
