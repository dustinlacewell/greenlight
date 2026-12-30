# Elements

**Not built.** The owner and the director settled this shape in a talk.

## The model

| | what it is |
|---|---|
| **Scene** | shots in order |
| **Shot** | has versions, uses elements |
| **Element** | has versions, can use other elements |
| **Version** | one candidate; remembers which versions of its elements it was made with |

- An element is one thing one can look at or listen to by itself, and say whether it got better. A planet is one. The weather on planets is one, shown on a plain ball. The solver behind the weather is a tool, and stays out.
- A shot uses an element and doesn't own it. Two shots can use the same one, and an element may exist before any shot needs it.
- No families, no levels, no tags. Two planets are two elements; what they share is an element both of them use.
- Links between elements never form a ring.

## Names

- A name says plainly what the thing is, with the ordinary word in it: "Stormy planet", "Ringed planet", "Planet weather".
- **The id never changes, the name may at any time.** Every link, verdict, heart, comment and folder goes by the id. So a rename is one line in one file, and nothing has to follow it.
- The search still finds a thing by a name it had before.
- The owner renames on the page. The crew renames with a command that takes many at once, so that a better convention can be laid over all of them in one go.
- Whoever makes a new element is shown the closest ones there are, by name and sentence. Nothing is refused.

## Pages

- **Elements**, a tab after Film: one grid, newest work first, one search over the name, the sentence, earlier names, and the shots and elements it is linked to.
- **An element's page** is the page of a shot: versions at the left, the picture, the talk at the right, and where it is used.
- **The page of a shot** lists its elements beneath its versions. Loose tests and stills lie folded at the foot, under what they were tests of. "Working material" goes.
- **The line above the title** is the way back: scene / shot / element, or Elements / element when one came from the tab.
- **Film** stays as it is: shots into scenes, scenes into the film.

## The order of work

1. The page of an element, its versions, the tab, the search, the way back, and renaming. They live in `timeline.json` beside the scenes ([the format](../formats/timeline.md)).
2. A version records what it was made with. A shot then says when it uses an older version of an element than the current one.
3. `masters/` goes: its "must be there" lines live on the element. This waits until the command has left Python, so that it is written once.

## What each test proves

- A renamed element keeps its versions, hearts, comments and links, and is found by its old name.
- An element used by two shots shows on both, and says both.
- A ring of links is refused.
- A shot made with an old version says so; one made with the current version says nothing.
