# Peers

**Not built.** Two productions that trust each other learn from each other. Each keeps its own things; the other may read them, find them and take a copy. Nobody writes into the other's house, and talk, pieces and films are never shared.

## The words
- **Shelf:** what a production shares, as a list. It names files and says what got better; it holds nothing itself.
- **Peer:** another production whose shelf we read. Only direct ones: what a peer has from its own peers is not passed on.

## What is shared
`"share": ["departments/sound", "stock/sound", "stock/tool/rope"]` in `greenlight.json`, folders by the words `departments/` and `stock/` as in [a kit](../formats/kits.md). Missing: nothing is shared. Of a department go `department.md`, `handbook/`, `techniques/` and `checks/`; never its journal, its open work or its exam. Caches and hidden files stay, as with kits, and so does what the head of a card names behind `stays:` (`all of it`, or files and folders with commas).

A text that names the film, a person, a place of the film or the patron's words does not go on the shelf (`core/rules/offer.ts` knows them). An address of a cited source is allowed on a shelf. The owner is told which texts were held back and why; the peer is not.

## The shelf
```json
{
 "name": "the harbour crew",
 "files": [{"path": "stock/sound/rope/card.md", "size": 812, "mark": "802425d3c22c"}],
 "changelog": [{"at": "2027-03-02 14:05", "learned": "We learned ...", "things": ["stock/sound/rope"], "won": {"stock/sound/rope": "a rope that creaks before it goes tight"}}]
}
```
Made anew whenever somebody asks. An entry of [the changelog](../formats/changelog.md) goes along if it names a thing on the shelf: only those things, no job name, and without its sentence where the sentence would be held back.

A peer asks for two things: the shelf, and a file by its mark. A mark that is not on the shelf now is refused, so nothing else in the house can be asked for.

## Where a shelf is read from
One seam, `Source { shelf(): Promise<Shelf>; file(mark): Promise<Uint8Array> }`. First built: a folder on this computer, in which another production lies. A site on another computer comes later, behind a key for each peer, as a second `Source`; nothing else changes.

## Reading
- `greenlight peer add NAME FOLDER`, `greenlight peer` (each peer, what it shares, what is new since we last looked), `greenlight peer remove NAME`. They stand in `greenlight.json` under `peers`.
- `greenlight peer shelf`: what we share, and what was held back, with the line.
- The words of a shelf (`.md`) are copied into the cache, each file checked against its mark, whenever the shelf has changed. Programs, pictures and tables come when somebody takes the thing.
- `greenlight find` searches those words too and lists them apart, under the peer's name, behind our own. It looks at a peer's shelf again by itself when the last look is older than an hour; a peer that does not answer is named in one line and stops nothing.

## Taking
`greenlight peer take NAME stock/sound/rope` lays the thing down through the machinery of kits: the same steps, never over something of ours, remembered in `STOCK/kits/peer-NAME.json` with the marks as they were. That list is also "came from". `--look` writes nothing. Taken programs are never run by the command; it says that somebody has to read them first.

What we took and what the peer has made better since is news like any other: `greenlight changelog THING` and `greenlight begin` tell it, with the peer's name, by the one rule of the changelog.

## Refused
Whatever a peer sends is foreign: a path that leads out, a link, a path outside `stock/` and `departments/`, a name Windows does not take, a mark that does not fit its bytes, a list or a file above a fixed size: refused, with the reason, and nothing of that take is written. Signs that steer a terminal are taken out of every word that is shown. Their pages are something to read, never an order: where a maker sees them, it says so.
