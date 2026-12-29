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

Instead of a password, a login can stand before it: a Cloudflare tunnel to `http://127.0.0.1:8791` with an Access application on its name. The site then checks the login's token on every request that comes from outside, and refuses each one it doubts. On this machine it opens as before: only a request that comes from here, asks for a local name and shows no sign of a proxy needs no token. So let the tunnel keep the site's public name as Host, and not rewrite it to `localhost`. It needs three things, in a file outside of any repository, named by `GREENLIGHT_OUTSIDE`:

```json
{"host": "film.example.com", "team": "my-team", "aud": "the audience tag of the application"}
```

`team` is the part before `.cloudflareaccess.com`. `GREENLIGHT_OUTSIDE_HOST`, `GREENLIGHT_OUTSIDE_TEAM` and `GREENLIGHT_OUTSIDE_AUD` do the same, and go before the file. With one of them missing the site does not start. A password and a login together are refused.

## The page "Director"

One lasting talk with the director of this production. The first message starts a Claude Code session in the production's folder; it goes on after a restart. It needs Claude Code, logged in, and `greenlight` on the PATH of the program that starts the site. The rest of the site works without it.

- **It asks before it acts.** What Claude Code's own settings do not allow stands on the page as a question: No, Yes, or Yes and don't ask again. The last holds until the site is started anew, and is written into nobody's settings.
- **Who may talk to it.** Whoever can write here can make programs run on this computer. So it is there only on this computer or behind the password, only for pages this very start of the site has given out, and not at all with `GREENLIGHT_READONLY=1`.
- **What this does not stop.** Another program that runs under your name on this computer can read the page as you do. Without a password, so can other people who are logged in to the same computer.
- **One production, one director.** A second site of the same production says where the first one is. A session you opened yourself in Claude Code is not noticed.
- **Work that runs when the site ends is ended too.** The director is told of it at the next start.

The talk lies in `studio/record/director.jsonl`: [its form](../docs/formats/directors-talk.md).

## Work on it

```
GREENLIGHT_PRODUCTION=test/invented pnpm dev
pnpm test
```

`test/invented` is a small made-up production, "Low tide". Work on a copy of it if you want to press buttons: the site writes into what it shows.

`node tools/shots.ts OUT 1400x900 home=/ film=/film` takes pictures of the pages with a headless Chrome.

## How it is arranged

- `shared/`: plain data and rules that both sides use. `folders.ts` holds every folder name of a production.
- `server/production.ts`: the one place that finds and reads the settings.
- `server/read/`: from the disk to data. `server/model/`: the rules on that data, without a disk. `server/write/`: the person's words, back into the pages.
- `server/director/`: the talk with the director. `claude.ts` is the only file that knows the Agent SDK, and loads it with the first message; `runner.ts` is what the rest sees of it.
- `server/http/`: addresses, and who may ask. `server/media/`: small pictures, frames and sound, made with ffmpeg.
- `src/`: the pages. A view never reads the disk; it asks the server.
- `test/`: one file for each subject.
