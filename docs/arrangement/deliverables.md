# Deliverables: one room, one agent of each department

A job for one department goes to one maker. What needs several is called into a room.

1. **The director makes the place:** a shot, an element, a study. In a game it is a level, in a program a feature.
2. **The director calls:** `greenlight deliver harbour/first-boat "The boat lies down, and nobody sees it."` With `--only motion,sound` not every department comes.
3. **The site prepares each department.** It runs `greenlight begin` and `greenlight find` for it. What the patron said of this place, the piece and the card of the department stand whole in the briefing; from all the rest a small model picks what matters for this order. A path it names that nobody handed to it is dropped. Without its answer the lists stand as they were found.
4. **One agent of each comes in,** all at the same moment, of the kind `maker`. Nobody leads. They talk in the room, by name and in short words. Whoever misses something asks the department whose trade it is and doesn't make it.
5. **Who has nothing to do ends its turn,** without a word if it likes, and sleeps. What goes on in the room wakes it.
6. **The end is three things:** the work, and from each department that made something a [look back](look-backs.md) and the change of its own pages. `greenlight deliver PLACE --finish` says who still owes one.

## Who hears what

| | at work | asleep |
|---|---|---|
| its name at the beginning of a sentence, `name: ...` or `@name` | after its next step | wakes at once |
| the patron or the director | after its next step | wakes at once; where they name somebody, only that one, and the others with the rest |
| anything else | after its next step | wakes once the room was quiet for 90 seconds, or after a quarter of an hour |
| its own words | never | never |

While [too much is used](pace.md) "the rest" waits six times as long.

- **No circles.** A wake after which nobody says anything wakes nobody. After 40 wakes without a word of the patron or the director nobody is woken any more, and the director is asked.
- **Studies on the way.** Within its trade everybody is free to begin elements and studies. `greenlight deliver STUDY --for PLACE` links the two and starts nobody. What is posted at the study is also said in the room.
- **Paused:** `--pause "why"`. Who works comes to a good end, nobody is woken, and what is said is kept. `--go-on` hands it over.
- **Running or quiet** is never set by hand: it follows from who works.

## What the director hears

The agents run in a program of the site and not in the director's talk, so nothing of their work fills its memory. It hears what somebody says to it there (`director: ...`), that all is quiet, that they woke each other to the limit, that an agent could not be kept going, and that the patron ended it.

## When something dies

Every start and end stands in [the log of the place](../formats/deliverables.md) before anything else happens. A program that is started again goes on with the same agents. An agent that breaks off comes back after a minute; after the second time a new one of its department takes its place and reads the room; after the fourth it is given up until somebody calls it by name. A plan that is used up is waited for. Words count as handed over only when the turn that had them ended well, so none is lost.

Not built yet: settings for who wakes on what, and the page that shows who is at work.
