# The word list

`studio/words.md` (`paths.words`): the crew's own names for things, and the signs of trouble. Written by the crew, read by `greenlight find` and checked by `greenlight place`.

```markdown
## Things
| thing | also called | see also | open first |
|---|---|---|---|
| boat | hull, skiff, a ship on its side | mud | masters/boat.md, stock/matter/boat |
| mud | wet sand, sea floor | boat | stock/matter/mud |

## Signs
| what you see | likely cause | open first |
|---|---|---|
| the mud looks like plastic, too smooth, a toy | one gloss everywhere, no water in the low places | stock/matter/mud, departments/matter/handbook/wet.md |
```

- A search knows only the words that stand on a page. Somebody who asks for a "skiff" does not find the page that says "boat": the list does that.
- `also called`, `see also`, `open first`: several, with commas. The best page comes first. `see also` holds names of other things in the list.
- `open first`: from the top of the production, or from the folder above departments, stock or masters. A thing in stock is named by its folder.
- `what you see` is what an eye or an ear notices, not the cause: that is all somebody has when they ask.

## How `find` puts pages in order

The need is compared with each passage (a paragraph, a list item, one row of a table), with its whole page, and with what the page says it is: folder, name, title and `what:` line. Pages named in the word list move up. The library (facts) and old talk (what happened) count for less, because they are many and long.

Four habits make a page easy to find:

- Say in `what:` what it is, in the words of somebody who needs it.
- One fault, one row of a table: first what one sees, then the cause, then the cure.
- What stands goes to masters, stock, a handbook or a check. A journal and `open/` are shown last.
- Give a new thing its line in the word list.

`find` never says that we have nothing. It names the words that stand on no page of ours, and one asks again in other words.

The index lies in the cache (`cache/greenlight/find.sqlite`). It is made at the first search, which takes about a minute for ten thousand pages. After that only changed pages are read. It can be deleted at any time.
