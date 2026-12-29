# The site

Where the person who owns the film watches it, gives a verdict, marks a spot in a picture, answers questions, and reads what the crew did. It reads the pages of a production and writes only that person's own words into them.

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

**Who can open it.** Only the computer it runs on. To open it to others, set a password and put the site behind something that speaks HTTPS: without that, the password can be read on the way.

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
- `server/http/`: addresses, and who may ask. `server/media/`: small pictures, frames and sound, made with ffmpeg.
- `src/`: the pages. A view never reads the disk; it asks the server.
- `test/`: one file for each subject.
