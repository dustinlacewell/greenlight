# The film as its owner puts it together

`vision/cut.json`: one timeline. Its scenes and the shots in them, first to last, and which version of a shot is the current one.

The words: the film is the whole. A scene is one part of it, and shots go into it. A shot is one thing we set out to film. Only shots go into the film, never a test, a part or an older version of one: those lie on the shot's own page. A clip is a shot at one place in the film.

```json
{
 "version": 2,
 "scenes": [
  {
   "id": "the-harbour",
   "name": "The harbour",
   "clips": [
    { "id": "first-boat", "shot": "first-boat" },
    { "id": "the-crane", "shot": "the-crane", "from": 1.5, "to": 6 },
    { "id": "first-boat-2", "shot": "first-boat", "to": 3 }
   ]
  }
 ],
 "stands": {
  "first-boat": "studio/output/harbour/first-boat/tilt-2.mp4"
 }
}
```

- `version`: of this shape. The site reads 2.
- `scenes`: the owner's own. They add, name, move and remove them. They need not be the scenes of the list of shots (`timeline.md`).
- `clips`: each has an `id` of its own in the whole film, and the id of its `shot`. The same shot may lie in the film more than once.
- `from`, `to`: may be missing. The seconds of the shot's film where a trimmed clip begins and ends.
- `stands`: the id of a shot or an element (`timeline.md`), and the film the owner chose as its current version; an element's may be a picture or a sound too. A clip is always of a shot.

The site alone writes it, for the owner. No command writes it, and no maker does.

While there is no file, the scenes are those of the list of shots, in their order, all empty.

## The current version of a shot

The film follows it: a better version comes into the film by itself, at each place where the shot lies.

1. The one the owner chose. They can choose only one they were shown (`sent-list.md`).
2. Else the shot's best film: the crew's `pick`, else the newest that was shown and not refused.
3. Else none: the shot is not filmed yet.

## How long it is

A clip is as long as the film of its shot. A trimmed clip is as long as `to` minus `from`. The film is as long as its clips together. No length is planned.

A clip of a shot with no film is an empty place without a time. When a new version is shorter than a trim, the trim is cut to fit. A trim that lies outside its film counts for nothing.

## When things change

- A clip whose shot is no longer in the list of shots, or is dropped there, is passed over. It stays in this file, and is back in its place when the shot is back in the list.
- The site writes the whole file at one time. Each window sends the stamp of the file it had read. When the file has another by then, nothing is written and the page says so.
- A file that can't be read is told on the page and never written over.
- `greenlight sweep` never removes a film that is named here.

"Play the film" follows this file as soon as it is there. Until then it plays one film of each shot, in the order of the list of shots.
