# The film as its owner puts it together

`vision/cut.json`: one timeline. Its scenes and the clips in them, first to last, and which clip stands for each shot.

The words: the film is the whole. A scene is one part of it, and clips go into it. A shot is one thing we set out to film. A clip is one video file of a shot: the whole shot, another try, or a part of it.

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
    { "id": "first-boat-2", "shot": "first-boat", "file": "studio/output/harbour/fog-tests/drift.mp4" }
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
- `clips`: each has an `id` of its own in the whole film, and the id of its `shot`. The same shot or film may lie in the film more than once.
- `file`: may be missing. Without it the clip follows the film that stands for its shot. With it the clip is that film: the whole shot, another try, or a part of it.
- `from`, `to`: may be missing. The seconds of the film where a trimmed clip begins and ends.
- `stands`: the id of a shot, and the film the owner chose to stand for it.

The site alone writes it, for the owner. No command writes it, and no maker does.

While there is no file, the scenes are those of the list of shots, in their order, all empty.

## What stands for a shot

Only a film of the shot that was shown to the owner can (`sent-list.md`). A picture, a sound, a trial that was not shown and everything in the `pieces` of a shot never does.

1. The one the owner chose.
2. Else the newest with a heart.
3. Else the newest.

## How long it is

A clip is as long as its film. A trimmed clip is as long as `to` minus `from`. The film is as long as its clips together. No length is planned.

A clip with nothing filmed, or whose `file` is gone, is an empty place without a time. When a film becomes shorter than a trim of it, the trim ends with the film. A trim that lies outside its film counts for nothing.

## When things change

- A clip whose shot is no longer in the list of shots, or is dropped there, is passed over. It stays in this file, and is back in its place when the shot is back in the list.
- The site writes the whole file at one time. Each window sends the stamp of the file it had read. When the file has another by then, nothing is written and the page says so.
- A file that can't be read is told on the page and never written over.
- `greenlight sweep` never removes a film that is named here.

"Play the film" follows this file as soon as it is there. Until then it plays one film of each shot, in the order of the list of shots.
