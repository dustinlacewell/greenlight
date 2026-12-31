# Kits

A kit is a folder with parts for film making that somebody hands to another production: renderers, sound makers, camera tools, guides. `kit.json` at its top says what goes where. Written by whoever makes the kit, read by `greenlight take-in KIT`.

```json
{
 "name": "weather",
 "what": "rain, mist and the way a camera walks through them",
 "version": "2",
 "stock": ["sound", "camera/walk", "mix.py"],
 "departments": {
  "camera": ["guides/walking.md"],
  "sound": ["guides/drizzle.md"]
 },
 "not": ["sound/sketches", "*.wav"],
 "next": "greenlight find \"drizzle on a tin roof\""
}
```

- `name`: small letters, digits and dashes. Every later version of the kit keeps it: that is how a production knows it again.
- `what`, `version`: may be missing. The command only shows them.
- `stock`: files and folders. Each goes into the production's stock under the same path, so that parts which find each other from the top of the kit still do. `kits` is taken.
- `departments`: pages, each for the handbook of that department (`DEPARTMENTS/NAME/handbook/PAGE.md`). `greenlight begin` lists them for its makers when they are relevant to the task. One page may go to several departments.
- `not`: what of all these stays behind: a path, a folder, or a sign like `*.wav`. Hidden files and caches (`__pycache__`, `node_modules`) always do.
- `next`: what somebody does first when the kit is in, in one line. The command prints it.
- Everything else in the folder is not taken: a README, tests, finished films.

Paths are written from the top of the kit, with `/`. One that leads out is refused, and so is a link; then nothing at all is written.

Give every page [its head](page-heads.md) and every part in stock a `card.md`: that is how `greenlight find` finds them. A page without a head comes along, and is named.

## What happens to each file

| in the production | what the command does |
|---|---|
| nothing of this name | lays it down, also when it was there once and is gone |
| the same content (line ends do not count) | nothing |
| what this kit laid down, unchanged, and the kit has a newer one | replaces it |
| what this kit laid down, changed by you, and the kit has a newer one | leaves it alone and names it |
| what this kit laid down, changed by you, and the kit has nothing newer | nothing |
| something else of this name | leaves it alone and names it |

A page is also left alone when its department does not exist here, or when the shared craft has a page of its name: yours would hide that one.

A file that is no longer in the kit is named, never deleted.

`greenlight take-in KIT --look` says all this and writes nothing. The command leaves with 0 when all is well, and with 1 when something was left alone, a page has no proper head, or the kit was refused. What could come has come then, too, unless the kit was refused.

## What is remembered

`STOCK/kits/NAME.json`, written by the command, one for each kit:

```json
{
 "name": "weather",
 "version": "2",
 "at": "2027-03-02 14:05",
 "files": {
  "departments/camera/handbook/walking.md": "802425d3c22c",
  "stock/sound/drops.py": "1f0c5ab9e310"
 }
}
```

- `files`: what this kit laid down or found there with the same content. A place begins with `stock/` or `departments/`, wherever the production keeps those two folders.
- The sign behind it: the first 12 of the SHA-1 of the bytes, of a text with LF at its line ends.
- `peer-NAME.json` beside it is the same list for [a peer](peers.md). There `taken` says when each thing was last taken.
- Without this list every file that differs from the kit counts as yours. Keep it in git with the rest.
