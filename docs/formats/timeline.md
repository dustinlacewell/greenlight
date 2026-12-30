# The list of shots

`vision/timeline.json`: the sections, scenes and shots of the film, as the crew keeps them. It says what there is. What the film is made of, and in what order, is the owner's (`cut.md`).

```json
{
 "film": { "title": "The Harbour" },
 "sections": [
  { "id": "day", "name": "The day", "scenes": [
   { "id": "harbour", "name": "The harbour", "domain": "harbour", "shots": [
    {
     "id": "first-boat",
     "name": "The first boat",
     "state": "test",
     "line": "A boat comes out of the fog.",
     "where": ["studio/output/harbour/first-boat"],
     "uses": ["harbour-fog"],
     "pieces": [{ "name": "The fog", "where": "studio/output/harbour/fog-tests" }]
    }
   ] }
  ] }
 ],
 "elements": [
  {
   "id": "harbour-fog",
   "name": "Harbour fog",
   "was": ["The grey"],
   "line": "Fog that comes in off the water and parts round a mast.",
   "where": ["studio/output/harbour/fog"],
   "uses": []
  }
 ]
}
```

- A shot is one place in the film. Trials, tests and pieces of it lie inside it and are never shots beside it.
- `id`: stays the same for the whole production. The owner's film names it.
- `where`: folders, files or a pattern with `*`, where the work on the shot lies. The films there that were shown to the owner are its takes.
- `pieces`: may be missing. What was made on the way to the shot and is no version of it: a `name`, and `where` it lies, as one place or a list of places. The 160 newest files of a piece are shown. A film here is never its current version.
- `uses`, on a shot or an element: may be missing. The ids of the elements it is made with. An id that is not there is passed over, and so is a link that would close a ring.
- `state`: `planned`, `concept`, `test`, `shown`, `loved`, `done` or `dropped`.
- `seconds`, on a scene or a shot: may be missing. A length somebody planned. The owner's film does not use it.

## Elements

An element is one thing one can look at or listen to by itself, and say whether it got better: a planet, the weather on planets, a fog, a hall, the sound of rain. It is made better apart from any shot, and any number of shots and elements may use it. A solver or a recipe is no element.

- `id`: stays the same for the whole production and is shared with no scene or shot. Verdicts, hearts, comments and the owner's choice of a current version (`cut.md`) hang on it.
- `name`: may change at any time, and nothing has to follow. It says plainly what the thing is.
- `was`: may be missing. The names it had before, newest first; the search finds it by them.
- `line`: one sentence that says what it is.
- `where`, `pick`: as for a shot. The films, pictures and sounds there that the owner was shown or has judged, and the `pick`, are its versions; the rest are tests.
- A new element gets one folder, `elements/ID` in the output folder. It has no room and no way through.

Without this file the site makes the list from the folders of the areas (`areas-and-pieces.md`), and the list can't be changed on the page. The owner's film can.
