# The console keys: take-over page

This page goes when the look has been taken and the switch is gone.

## What stands

- The talk page made of the family of parts in `src/console/`, only with `?keys` in the address (`src/console/trial.ts`). Without it the old page shows.
- The menu, the phone's foot and the bell as keys, the box of steps, the row of meters, quotes in the typed words.
- The sheets in `src/console/made/`, made by `draw.ts`; `look.ts` takes photographs, `hand.ts` films a hand pressing keys.
- The light follows a film that is moved while it stands. Seen on the desk, good.

## Second round: designed, nothing of it built yet

Rule: every control has one place, always there; what has nothing to show stays, dark.

- Dock, first row on a desk: model and effort (key, 150 px); Chat, 5 hours, Week (name and plain bar, no mark, no number); then to the newest, At work (lamp), Stop. A phone: the keys in one row, the three bars in a strip under it.
- Dock, second row: a slot of fixed height (4 lines, 3 on a low screen or a phone) that scrolls inside; at its right point and picture, under them Send.
- What comes and goes (trouble, no line, a question, what is quoted or pointed at, pictures) lies on a strip over the foot of the talk and moves no control. The talk gets room under its last words for it.
- One tip for the whole site: one popover, one listener for `data-tip`; pointer, keyboard focus, tap. `Key` turns its `title` into it.
- Model key opens a grid: models down, effort across, small latching keys with a lamp; a pair that does not exist is a dark blank. Data: `shared/models.ts`, which another hand writes; it was not there yet.
- At work opens one panel of fixed size: Makers, Running, Planned, each with an empty state. A maker: sign and name of its department large, under it the job and the time; without one, Helper. Needs `dept` and `began` in `AtWork`; missing until the server tells them.
- Pressing Chat still opens the choice of size and "Compact now".
- Keys: corner 3 px, wider gap, taller cap so that its side is seen, a finer and brighter edge, a lighter moulding (`tools/console/sheets.ts`, `solid.ts`). Under the pointer the key is lit clearly more and gives a little.
- A test holds the box of each control the same to the pixel: at rest, thinking, 0, 1 and 6 makers, one and six lines, 1600, 1280 and 390 wide.

## Next step

Draw the design page and show its picture. Then the keys' sheets, the dock, the tip, the grid, the panel, the test.

## Not looked at

The old page without `?keys` since `useTalk.ts` and `useFoot.ts` changed; a real phone; whole screen; reduced motion; strong contrast.
