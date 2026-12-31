# Deliverables: one room, one agent of each department that is needed

A job for one department goes to one maker. What needs several is called into a room.

1. **The director makes the place:** a shot, an element, a study. In a game it is a level, in a program a feature.
2. **The director calls:** `greenlight deliver harbour/first-boat "The boat lies down, and nobody sees it." --with motion,sound`: those the job plainly needs. Without `--with` it shows which departments the production has and calls nobody; `--all` calls every one. While [too much of the plan is used](pace.md) nobody is called either, unless the call says `--now`.
3. **The site prepares each department.** It runs `greenlight begin` and `greenlight find` for it. What the patron said of this place, the piece and the card of the department stand whole in the briefing; from all the rest a small model picks what matters for this order. A path it names that nobody handed to it is dropped. Without its answer the lists stand as they were found. A briefing that can't be written at all is tried three times; then the agent runs its own `greenlight begin`.
4. **One agent of each comes in,** all at the same moment, of the kind `maker`. Nobody leads. They talk in the room, by name and in short words. Whoever misses something asks the department whose trade it is and doesn't make it.
5. **Whoever is missing is called in.** Everybody in the room, and the patron, can call any other department of the production by its name. It comes with a briefing of its own and reads what was said. Each agent is told who can be had, and that a call costs a whole start.
6. **Who has nothing to do ends its turn,** without a word if it likes, and sleeps. What goes on in the room wakes it.
7. **The end is three things:** the work, and from each department that made something a [look back](look-backs.md) and the change of its own pages. `greenlight deliver PLACE --finish` says who still owes one.

## Who hears what

| | at work | asleep |
|---|---|---|
| its name as a call: `name: ...` or `name, ...` where a sentence begins, or `@name`. In the patron's words, its name anywhere | after its next step | wakes at once |
| the patron or the director | after its next step | wakes at once; where they name somebody, only that one, and the others with the rest |
| anything else | after its next step | wakes once the room was quiet for 90 seconds, or after a quarter of an hour |
| its own words | never | never |

While [too much is used](pace.md) "the rest" waits six times as long.

- **No circles.** A wake after which nobody says anything wakes nobody. After 40 wakes without a word of the patron nobody is woken or called in any more, and the director is asked: `--go-on`, or `--finish`. The director's own words count like all others.
- **Everybody speaks as itself.** In the shell of an agent of a room, `greenlight room` and `greenlight feed` take no name but its own: nobody there writes as the director or the patron.
- **Studies on the way.** Within its trade everybody is free to begin elements and studies. `greenlight deliver STUDY --for PLACE` links the two and starts nobody. What is posted at the study from then on, and what the patron writes beneath it, is also said in the room.
- **Paused:** `--pause "why"`. Who works comes to a good end, nobody is woken, and what is said is kept. `--go-on` hands it over, and whoever was stopped in the middle goes on.
- **One of each.** After `--finish --anyway` and a new call, a department begins only when its agent from the round before is gone.
- **Running or quiet** is never set by hand: it follows from who works.

## What it costs

`greenlight deliver PLACE` says for each department, and in all, how often it was started and woken, and the tokens it read and wrote, its briefing among them. A turn that was cut off hard is named as not counted.

## What the director hears

The agents run in a program of the site and not in the director's talk, so nothing of their work fills its memory. It hears what somebody says to it there (`director: ...`), that all is quiet, that they woke each other to the limit, that an agent could not be kept going, and that the patron ended it.

## When something dies

Every start and end stands in [the log of the place](../formats/deliverables.md) before anything else happens. A program that is started again goes on with the same agents. An agent that breaks off comes back after a minute; after the second time a new one of its department takes its place and reads the room; after the fourth it is given up until somebody calls it by name. The same holds where the program of the rooms falls again and again: after 5 seconds, a minute, 5 minutes, then no more, and the director is told. When the program is ended hard its agents end with it; only a command they had running may go on, and they are told to look. A plan that is used up is waited for. Words count as handed over only when the turn that had them ended well, so none is lost.

A newer version of the site waits up to 20 minutes for those at work, starts nobody meanwhile, and then takes them over in the middle. They go on at once.

Not built yet: settings for who wakes on what, and the page that shows who is at work.
