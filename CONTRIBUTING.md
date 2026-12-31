# Contributing

## A page of craft

Your production learned something that would help any film. Then:

1. Write it as a page of a department in your production: `studio/departments/DEPARTMENT/handbook/PAGE.md`. One page answers one question. What holds only for your film stands beside its vision, in `studio/vision/departments/DEPARTMENT.md`, and stays there. Say what to do, why, and how one notices that it went wrong.
2. `greenlight offer PAGE --to PATH/TO/greenlight/craft`. It says no while the page still holds a name, a path, a day or words from your film. Tell a painful day as an invented example.
3. Read it once more as a stranger. The check knows names, not stories.
4. Open a pull request. Say in it where the lesson held: in one place, or in several.

A page that corrects an existing one is worth more than a new one. Change the line that is wrong; do not add a second below it.

What does not belong here: pictures, sounds, models, renderers, research libraries, anything of one film.

## A format

The command and the site never call each other. They share files, and `docs/formats/` says what those look like. To change one:

1. Change its page in `docs/formats/` first.
2. Change the command and the site in the same commit.
3. Say in the pull request what somebody with an older production has to do.

## Code

- TypeScript that Node runs as it is. `core/` and `command/` lean on nothing but Node. Text and rules stand in `core/`, one file for each command in `command/commands/` ([how one is written](command/README.md)).
- A command prints plain sentences, and leaves with a code other than 0 when it says no.
- Every rule has a test.

```
cd site
pnpm install
pnpm test
```

They are the tests of the command and of the site. Those of films are left out where ffmpeg is missing. Those of the line for the graphics card need Python, because renderers in Python stand in that line, too; no card is used.

## Language

Plain English that somebody understands who came in a minute ago. A handful of words are ours, and each is explained in [the roles](docs/arrangement/roles.md). Please do not add more.
