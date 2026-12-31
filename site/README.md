# The site

Where the person who owns the film watches it, gives a verdict, marks a spot in a picture, answers questions, and reads what the crew did. It reads the pages of a production and writes only that person's own words into them, and the talk with the director.

## Run it

Node 24 or newer, pnpm, and ffmpeg.

```
pnpm install
pnpm build
GREENLIGHT_PRODUCTION=path/to/my-film pnpm start
```

It opens at http://127.0.0.1:8791. Without `GREENLIGHT_PRODUCTION` it looks for `greenlight.json` in the folder it was started from and in those above.

In PowerShell a setting is given first: `$env:GREENLIGHT_PRODUCTION = 'path/to/my-film'; pnpm start`.

| setting | what it does |
|---|---|
| `GREENLIGHT_PRODUCTION` | the folder of the production |
| `GREENLIGHT_CONFIG` | a settings file that lies outside of it |
| `GREENLIGHT_PORT` | another port; `site.port` in `greenlight.json` does the same |
| `GREENLIGHT_READONLY=1` | nothing is written into the production |
| `GREENLIGHT_CACHE` | where small pictures are kept |
| `GREENLIGHT_PASSWORD` | asks everybody for this password, 12 signs or more |
| `GREENLIGHT_HOST` | the address it listens on; refused without a password |
| `GREENLIGHT_OUTSIDE` | a file with the settings of a login that stands before the site, see below |

**Who can open it.** Only the computer it runs on. To open it to others, set a password and put the site behind something that speaks HTTPS: without that, the password can be read on the way.

Instead of a password, a login can stand before it: a Cloudflare tunnel to `http://127.0.0.1:8791` with an Access application on its name. The site then checks the login's token on every request that comes from outside, and refuses each one it doubts. Whoever comes through the login can also talk to the director, who runs programs on this computer: let the rule of the Access application name only people you would give the keyboard to. On this machine it opens as before: only a request that comes from here, asks for a local name and shows no sign of a proxy needs no token. So let the tunnel keep the site's public name as Host, and not rewrite it to `localhost`. [Step by step](../README.md#open-it-from-outside-behind-a-cloudflare-tunnel). It needs three things, in a file outside of any repository, named by `GREENLIGHT_OUTSIDE`:

```json
{"host": "film.example.com", "team": "my-team", "aud": "the audience tag of the application"}
```

`team` is the part before `.cloudflareaccess.com`. `GREENLIGHT_OUTSIDE_HOST`, `GREENLIGHT_OUTSIDE_TEAM` and `GREENLIGHT_OUTSIDE_AUD` do the same, and go before the file. With one of them missing the site does not start. A password and a login together are refused.

## The page "Director"

One lasting talk with the director of this production. The first message starts a Claude Code session in the production's folder. It runs in a program of its own beside the site. It needs Claude Code, logged in, and `greenlight` on the PATH of the program that starts the site. The rest of the site works without it.

- **It asks before it acts.** What Claude Code's own settings do not allow stands on the page as a question: No, Yes, or Yes and don't ask again. The last holds until the director is started anew, and is written into nobody's settings.
- **Who may talk to it.** Whoever can write here can make programs run on this computer. So it is there only on this computer or behind the password, only for pages this very start of the site has given out, and not at all with `GREENLIGHT_READONLY=1`.
- **What this does not stop.** Another program that runs under your name on this computer can read the page as you do. Without a password, so can other people who are logged in to the same computer.
- **One production, one director.** Every site of the same production on this computer shows the same one. A session you opened yourself in Claude Code is not noticed.
- **The site may end and start again.** The director and its makers work on, and the page finds them again. Its program ends by itself when no site has been there for ten minutes and nothing is in hand. After a new version of Greenlight or a change in `greenlight.json` it moves over as soon as nothing is in hand.
- **When its program ends in the middle of work,** with the computer for example, the makers' work ends too. The director is told of it at the next start.
- **What it shows.** It can put pictures, films and sounds of the production into the talk, one or many. A film plays there, a picture opens large.
- **Your words while it works** reach it between two of its steps. The line over the writing box says whether it thinks, writes or runs a step.
- **When it does not start,** `cache/greenlight/director/host.log` in the production says why.

The talk lies in `studio/record/director.jsonl`: [its form](../docs/formats/directors-talk.md).

## The week's tokens

At the foot of the menu stands how far the tokens of your plan are ahead of an even pace up to the reset, or behind it. The bar is what is used; the mark on it is where an even pace would stand. The site asks Claude Code for it, at most every five minutes and only while a page is open. It opens a session for the question and says nothing to a model, so it costs no tokens. The account is the one the director uses. Without a plan that has a week, or without Claude Code, nothing is shown.

## Short lines

Where the site cuts long words off (talks in the history, notifications, commands without a description), a small model may write one short line instead, marked with ≈. It is for the reader alone, and what the owner wrote is never handed to it. It costs tokens of the plan: 40 calls a day at most. Settings, "Summaries", chooses the model or turns it off. [How it works](../docs/arrangement/short-lines.md).

## Work on it

```
GREENLIGHT_PRODUCTION=test/invented pnpm dev
pnpm test
```

`test/invented` is a small made-up production, "Low tide". Work on a copy of it if you want to press buttons: the site writes into what it shows.

`node tools/shots.ts OUT 1400x900 home=/ film=/film` takes pictures of the pages with a headless Chrome.

## Work on it while it runs

Two sites can stand beside each other on one production: the lasting one, from a tested copy, and `pnpm dev` on another port, which shows each change as it is saved. The lasting one leads: it alone starts the director's program and makes small pictures beforehand. The rest of this chapter is about the lasting one.

The site reads its code when it starts, but its page from `dist` each time. So work on Greenlight in one folder, and let the site run from another:

```
GREENLIGHT_PRODUCTION=path/to/my-film node tools/release.ts ../../greenlight-live
```

It copies the last commit into `greenlight-live/COMMIT`, installs, tests and builds it there, lets it show the film once for reading only, and only then ends the site that runs. `greenlight-live/live` names the copy to run. What keeps your site alive starts it from there, again each time it ends:

```
while true; do (cd "greenlight-live/$(cat greenlight-live/live)/site" && node server/start.ts); sleep 1; done
```

If the new copy does not come up, the one before runs again. The director and its makers are not touched, so the director itself can work on Greenlight and put it live.

## How it is arranged

- `../core/`: what the site and the command both know: the pages, the rules, the production, and the one way a page is written: whole, under its lock. [The architecture](../docs/architecture.md) says more.
- `shared/`: plain data and rules that the server and the pages use.
- `server/production.ts`: the one place that finds and reads the settings. `core/formats/settings.ts` says what may stand in them.
- `server/read/`: from the disk to data. `server/model/`: the rules on that data, without a disk. `server/write/`: the person's words, back into the pages.
- `server/director/`: the talk with the director. The site holds one end of a line (`far.ts`), the director's own program the other (`host.ts`, `house.ts`); `link.ts` is what goes over it, and may only grow, because the two may be of different versions. `director.ts` is the talk itself. `claude.ts` is the only file that knows the Agent SDK, and loads it with the first message; `runner.ts` is what the rest sees of it.
- `server/http/`: addresses, and who may ask. `server/media/`: small pictures, frames and sound, made with ffmpeg.
- `src/`: the pages. A view never reads the disk; it asks the server.
- `test/`: one file for each subject.
