# Greenlight

Greenlight runs a video production made by a team of AI agents, with one person who owns the vision.

**Nothing moves on before somebody said yes.** That is what the name means, and what most of the tool does.

It is for somebody who has a film in their head, a coding agent on their computer (Claude Code, Codex or any other that can run commands and start further agents), and more ideas than hands. It does not make pictures. Your agents do that, with whatever renderer, model or camera you use. Greenlight gives them what a studio has:

- **departments** with their own craft: camera, light, sound, motion and nine more, each with a short handbook, checks and an exam
- **a room for each piece,** in which all departments talk and everybody hears everything
- **gates:** lists of questions that are answered in writing, and that can say no
- **strangers:** fresh agents who are told nothing and say what they see, before you have to
- **a memory:** what you loved, what you refused, in your own words, handed to every new maker
- **a screening room:** a site on your own computer where you watch, draw on the picture, and answer

Everything is a plain text file in your own folder. There is no account and no database, and Greenlight itself sends nothing anywhere. Only the page "Director" of the site, if you use it, starts Claude Code on your computer, and that talks to Claude.

## Install

Python 3.10 or newer. ffmpeg, for everything that opens a film. Then, in a checkout of this repository:

```
pip install .
greenlight help
```

The site needs Node 24 or newer and pnpm:

```
cd site
pnpm install
pnpm build
```

## The first ten minutes

```
greenlight init my-film --name "My film"
cd my-film
```

1. **Tell your agent who it is.** Copy the lines of `director-agent.md` into the instructions your agent reads (`CLAUDE.md`, `AGENTS.md`). It is the director from now on.
2. **Say what the film is.** `studio/vision/the-work.md` asks seven questions. Answer them with the director, in your words. Nobody can begin before that is done.
3. **Lay down the first piece:** `greenlight new piece opening/fog "Fog, a lamp, and the sound of water leaving."`
4. **`greenlight clock`** says what is missing next. The director runs it once an hour from here on.
5. **Open the site:** `GREENLIGHT_PRODUCTION=path/to/my-film pnpm start` in `site/`. Work appears there when it is ready for you.

**Or let the site hold the director.** Its page "Director" is one lasting talk with the director of the film, with no other program open. It needs [Claude Code](https://code.claude.com/docs/en/overview) on the same computer. Each person uses their own Claude login or API key, the one their Claude Code has; Greenlight never asks for it, keeps it or offers one: see [what the Agent SDK says about it](https://code.claude.com/docs/en/agent-sdk/overview).

**Somebody gave you a kit?** That is a folder with parts for film making: renderers, sound makers, camera tools, guides. `greenlight take-in KIT --look` says what would come into your production, and without `--look` it comes. Nothing of yours is written over. A kit is code and advice from somebody else, so take one only from people you trust. [How to make one](docs/formats/kits.md).

What happens then is told in [the life of a piece](docs/arrangement/the-life-of-a-piece.md).

## Where things are

- `docs/arrangement/`: how the work is arranged, one page for each part of it
- `docs/formats/`: every kind of page the command and the site share
- `docs/greenlight-json.md`: the settings of a production, and how to use Greenlight in one that exists already
- `docs/architecture.md`: how the code is built
- `craft/`: the shared departments. Worth reading even if you never run the command.

## How young it is

It grew out of one real production and was then rebuilt so that others can use it. The command and its tests are new. The file formats may still change, and then your pages have to change with them. The craft is what one crew learned, so parts of it will be wrong for your film: your own pages come after the shared ones, and may say otherwise.

It uses many tokens if you let it. `greenlight pace` watches that, but it can only warn.

## How to help

The most useful thing you can send is a page of craft that your film taught you. [CONTRIBUTING.md](CONTRIBUTING.md) says how.

## Licence

MIT. See [LICENSE](LICENSE).
