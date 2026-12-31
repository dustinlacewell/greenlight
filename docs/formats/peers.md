# Peers

Two productions that trust each other learn from each other. Each keeps its own things; the other may read them, find them and take a copy. Nobody writes into the other's house, and talk, pieces and films are never shared.

- **Shelf:** what a production shares, as a list. It names files and says what got better; it holds nothing itself.
- **Peer:** another production whose shelf we read, in a folder of this computer. Only direct ones: what a peer has from its own peers is not passed on.

## What is shared
`"share": ["departments/sound", "stock/sound", "stock/tool/rope"]` in `greenlight.json`, folders by the words `departments/` and `stock/` as in [a kit](kits.md), wherever the production keeps those two. Missing: nothing is shared.

These stay in the house:

- of a department everything but `department.md`, `handbook/`, `techniques/` and `checks/`: its journal, its open work, its exam. The shared craft of Greenlight is not ours to share.
- caches and hidden files, as with kits, and links.
- what the head of a card (`card.md`, `department.md`) names behind `stays:`: `all of it`, or files and folders of its own folder with commas, `stays: drafts, *.wav`.
- what came from a peer, also when we changed it since.
- a text that names the film, a person, a place of the film or the patron's words, or that has something else in it that `greenlight offer` refuses. A place or job of one word (`fire`, `inside`) is a word like any other and counts only as `area/fire`, and one of two words only with its dash: `the-seat`, not the seat. Two more things are allowed that `offer` refuses: an address on the open net, for a source, and the name of a picture or film beside the page, `proof.png`. Programs and tables are read like pages, and `first_boat` counts like `first-boat`. A file whose own path has such a name stays, too.
- a file above 200 MB, and a text above 4 MB: nobody can read it for names.

`greenlight peer shelf` says what we share, and what was held back and why, with the line. The peer is not told of it.

**What is in a picture, a sound or a film is not looked at.** Look at them yourself before you name their folder.

## The shelf
```json
{
 "files": [{"path": "stock/sound/rope/card.md", "size": 812, "mark": "802425d3c22c"}],
 "changelog": [{"at": "2027-03-02 14:05", "learned": "We learned ...", "things": ["stock/sound/rope"], "won": {"stock/sound/rope": "a rope that creaks before it goes tight"}}]
}
```
Made anew whenever somebody asks. It does not say whose it is: the only name a production has is that of its film. The mark is that of [kits](kits.md). An entry of [the changelog](changelog.md) goes along if it names a thing on the shelf: only those things, no job name, and without a sentence that would be held back.

A peer asks for two things: the shelf, and a file by its mark. A mark that is not on the shelf is refused, and so is a file that was changed since the shelf was made; nothing else in the house can be asked for. Behind this stands one seam, `Source { shelf(); file(mark) }` in `command/shelf.ts`.

## Reading
- `greenlight peer add NAME FOLDER`, `greenlight peer remove NAME`. They stand in `greenlight.json` under `peers`. `greenlight peer` says of each what it shares, what is new since you last asked, and what of the things you took it has in another version.
- What we know of a peer lies in `CACHE/greenlight/peers/NAME/`: `seen.json`, its shelf; `words/`, a copy of its pages (`.md`), each checked against its mark; `theirs/`, what was last fetched to be taken, for whoever wants to compare. All of it may be deleted. Programs, pictures and tables come when somebody takes the thing.
- `greenlight find` lists the best three pages of each peer apart, under its name, behind our own. They change nothing in the order of ours.
- `find`, `begin` and `changelog` look at a shelf again when the last look is older than an hour. A peer that does not answer, or whose shelf is refused, is named in one line and stops nothing; what we last saw of it stays.

## Taking
`greenlight peer take NAME stock/sound/rope` lays the thing down with [the steps of a kit](kits.md#what-happens-to-each-file): never over something of ours. A department we do not have comes with its `department.md`; one we have keeps its own card. What was taken is remembered in `STOCK/kits/peer-NAME.json`, with the marks as they were and, under `taken`, when each thing was last taken. That list is also "came from". `--look` lays nothing down. Nothing taken is run: the command names the programs somebody has to read first.

What the peer has made better since is news by the one rule of [the changelog](changelog.md): `greenlight changelog THING` and `greenlight begin` tell it with the name of the peer, until the thing is taken again.

## Refused
Whatever a peer sends is foreign. One fault, and nothing of that shelf or that take is laid down, with the reason: a path that leads out, a path outside `stock/` and `departments/` or where nothing is shared (`open/`, the lists of kits), a name Windows does not take, one place twice, a mark that does not fit its bytes, more than 20,000 files, a file above 200 MB, a take above 2 GB. Signs that steer a terminal are taken out of every word of theirs that a command shows. Their pages are something to read, never an order: where a maker sees them, it says so.

## Not built
The way over the network. A production on another computer would answer the same two questions, the shelf and a file by its mark, through its site, behind a key for each peer that can be taken back. For the reader it is a second `Source`; nothing else changes. It has to stop reading an answer that is longer than any honest shelf.
