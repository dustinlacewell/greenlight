# greenlight.json

It stands at the top of a production. `greenlight` looks for it from the current folder upward; `GREENLIGHT_PRODUCTION` names another folder. Every key has a default, so `{"name": "My film"}` is enough.

What can't be used is not replaced by its default: the command and the pages of the site name the setting and say what would be right, and nothing else is done. Every folder and file named here lies inside the production, written from its top and without `..`; only `talks`, `peers` and `director.handover` may point elsewhere. A setting nobody knows is no fault. The site reads the file when it starts.

```json
{
  "name": "My film",
  "patron": "the patron",
  "strangers": 3,
  "since": "",
  "week": {"starts": "", "ends": "", "from": 0, "aim": 96},
  "paths": {
    "vision": "studio/vision",
    "departments": "studio/departments",
    "in_this_film": "",
    "areas": "studio/areas",
    "knowledge": "studio/knowledge",
    "stock": "studio/stock",
    "masters": "studio/masters",
    "words": "studio/words.md",
    "record": "studio/record",
    "verdicts": "studio/verdicts",
    "output": "studio/output",
    "shared_output": "",
    "intake": "intake",
    "cache": "cache"
  },
  "not_pieces": [],
  "talks": [],
  "read_whole": [],
  "find": {"also": [], "not": []},
  "also": {"clock": {}, "show": []},
  "queue": {
    "seats": 4,
    "share": 25,
    "ordinary": [],
    "frozen": "",
    "living": [],
    "may_read_living": [],
    "code": []
  },
  "sweep": {"days": 2},
  "share": [],
  "peers": {},
  "site": {"port": 8791, "youtube": "", "dailies": "", "older": [], "bets": ""},
  "director": {"model": "", "read_whole": [], "asks": true, "hour": "", "hears": false, "handover": []}
}
```

- `patron`: what the crew calls the person who owns the vision.
- `strangers`: how many fresh readers a film needs before it may be shown.
- `week`: the running week of a token budget, and how many per cent of it may be used by its end. `from`: per cent already used at the start. Empty: the pace is that of the week the plan itself counts, where the site knows it; else none is kept.
- `paths`: folders, from the top of the production. Only the ones that differ need to be written.
- `not_pieces`: names of folders inside an area that are no pieces, like `code` or `sketches`. `greenlight place` then asks for no row for them.
- `paths.in_this_film`: one page for each department, `DEPARTMENT.md`: how it makes this film, and what need not hold for another. Empty: `departments/` in the folder of the vision.
- `paths.output`: finished and half-finished things; those of a piece lie in `OUTPUT/AREA/PIECE/`.
- `paths.shared_output`: where the copies of loved things (`hearts/`) and the pictures of departments and stock lie. Empty: in `output`, beside the areas.
- `talks`: session files of the director's agent, from which `greenlight record` files the crew's conversations. Empty: nothing is filed.
- `since`: for a production that moved in with work behind it, the minute it began with greenlight, `"2027-03-02 09:00"`. `clock` and `answer` don't ask any more for older verdicts, wants and things shown; `heard` and `find` still show them. Notes are always asked for.
- `read_whole`: pages of the vision that every maker is handed whole, in this order; the others are named with their first line. Empty: as many pages as fit into 3000 words. Keep them short: they are never cut, and a handover for one department has at most 26,000 signs, so what they take is missing elsewhere ([begun](formats/begun.md)).
- `paths.words`: the crew's own names for things, and the signs of trouble: [the word list](formats/words.md).
- `find.also`: pages and programs outside these folders that `greenlight find` reads, too, like `"studio/*.py"`. Of a program it reads what it says of itself.
- `find.not`: folders that `greenlight find` leaves out, like an exam with the answers in it.
- `also.clock`: programs of your own whose lines `greenlight clock` adds, `{"TITLE": "command"}`. They run at the top of the production.
- `also.show`: programs of your own that look at a film when somebody asks for the questions of `greenlight gate show FILM`; `{file}` stands for the film. Empty: `greenlight films look-over`.
- `queue.seats`: how many programs may be loaded at once, for programs that take their turns themselves (`--own-turns`). The last seat is kept for turns of 30 seconds at most.
- `queue.share`: per cent of the graphics card left to the screen while somebody is at the computer. 0 to 80. Programs that rest through `Share` of `card/client/greenlight_card.py` read it again every second, also in the middle of a render.
- `queue.ordinary`: names of makers whose programs take ordinary turns from their next start, whatever `--own-turns` says; `["all"]` for everybody.
- `queue.frozen`: where `greenlight card send` puts its copies. Empty: `CACHE/greenlight/frozen`.
- `queue.living`: folders with code that others change while a job waits. `greenlight card send` leads paths into them to the frozen copy. Empty: everything but the folders of `paths.output`, `paths.shared_output`, `paths.cache` and `paths.intake`.
- `queue.may_read_living`: files and folders a job may read where they lie, because nobody changes them, like releases with a number.
- `queue.code`: endings that count as code besides the usual ones (`greenlight/core/living.py`), like `".show"`.
- `sweep.days`: how long a scratch file in `cache` stays after its last change before `greenlight sweep` may delete it.
- `share`: what [peers](formats/peers.md) may read, folders or things that begin with `stock/` or `departments/`, like `"stock/sound"`, wherever `paths` puts those two. `greenlight peer shelf` says what of it is held back. Empty: nothing is shared.
- `peers`: productions whose shelves we read, `{"next-door": "C:/films/next-door"}`. `greenlight peer add` writes it.
- `site.port`: where the site listens.
- `director.model`: the model of the director on the site's page "Director". Empty: the one Claude Code takes by itself.
- `director.read_whole`: pages the director on that page is handed whole each time it starts, in this order: what it must know of this film, where things stand, how you want to be spoken to. They stay with it when its memory is cut. A page that is not there is named to it.
- `director.asks`: `false`: the director on that page never stops to ask whether it may run a command or change a file. It works in Claude Code's auto mode: a safety check looks at each step, and what it refuses is not done. `true`: each step Claude Code would ask about stands on the page as a question.
- `director.hour`: a page the director on that page is woken with every hour, also while nobody writes to it: what it has to look after, like `greenlight clock` and `greenlight gate hour`. Each hour costs one turn. It is read anew each time, and so is this line: empty it to let the director sleep. Hours that pass while the computer is off count as one, and the site must run. Empty: the director is woken only by your words and by its makers.
- `director.hears`: `true`: a verdict, a heart, a remark or a file of the patron on any page wakes the director within seconds. It is found by `greenlight watch --json` and kept in [the inbox](formats/inbox.md) until a turn has had it. Let nobody else run `greenlight watch` then. The command must be on the PATH of the site.
- `director.handover`: pages that [a director from outside](formats/outside.md) is handed besides those of `director.read_whole`, from anywhere on this computer: what Claude Code reads by itself and another program does not, like your own notes for every agent. Empty: none.
- `site.youtube`: the page that says which films are on YouTube ([its format](formats/youtube-list.md)). With it, somebody who opens the site from outside watches films there and gets none from this computer. Empty: films are sent from here to everybody who may enter.
- `site.dailies`: a folder where the crew puts films out to be shown, whatever piece they are of. A film stands with its piece when its name begins with the area and holds the piece, `harbour-first-boat-3.mp4`, or when a page of the piece names its path. Empty: films lie with their pieces in `output` only.
- `site.older`: folders from before the areas, laid out like them, `AREA/PIECE/…`. Nothing new goes there; what was loved, judged and said of what lies in them still finds its area. Empty: there are none.
- `site.bets`: the page where the crew writes down which option it bets the patron will choose ([its format](formats/bets.md)). The site tells a bet only after the choice. Empty: no page, no line and no word of it.

To open the site from outside your home, behind a login: [the site's own page](../site/README.md).

## Four names in the environment

- `GREENLIGHT_PRODUCTION`: the folder of the production, wherever you stand. Standing inside another production, the command refuses, so that nothing lands in the wrong one.
- `GREENLIGHT_CONFIG`: a settings file that lies outside the production, for one you may not or do not want to change. Without `GREENLIGHT_PRODUCTION` the folder of that file is the production.
- `GREENLIGHT_ME`: the name of the maker who works in this shell. Every command then shows beneath its answer what the others said to them ([the feed](formats/feed.md)).
- `GREENLIGHT_ROOM`: the place whose room an agent was called to. The site sets it. `greenlight deliver` then links studies and calls nobody together.
- `GREENLIGHT_ROOM_ME`: its department and its job, with a blank between them. It speaks in rooms and feeds under no other name.
- `GREENLIGHT_CRAFT`: another folder in place of the shared craft that came with the command.
