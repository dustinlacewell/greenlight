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
     "pieces": [{ "name": "The fog", "where": "studio/output/harbour/fog-tests" }]
    }
   ] }
  ] }
 ]
}
```

- A shot is one place in the film. Trials, tests and pieces of it lie inside it and are never shots beside it.
- `id`: stays the same for the whole production. The owner's film names it.
- `where`: folders, files or a pattern with `*`, where the work on the shot lies. The films there that were shown to the owner are its takes.
- `pieces`: may be missing. What was made on the way to the shot and is no version of it: a `name`, and `where` it lies, as one place or a list of places. The 160 newest files of a piece are shown. A film here is never its current version.
- `state`: `planned`, `concept`, `test`, `shown`, `loved`, `done` or `dropped`.
- `seconds`, on a scene or a shot: may be missing. A length somebody planned. The owner's film does not use it.

Without this file the site makes the list from the folders of the areas (`areas-and-pieces.md`), and the list can't be changed on the page. The owner's film can.
