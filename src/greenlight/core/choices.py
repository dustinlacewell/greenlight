"""Options of one shot, shown on one day with notes that begin `Option 1:`, `Option 2:`: one question to the patron
(docs/formats/sent-list.md). The site's twin is server/model/choice.ts."""
import re
from dataclasses import dataclass

from greenlight.core import shots as film

_MARK = re.compile(r'option\s+([1-9])(?:\s+of\s+[1-9])?\s*(?:[:.,)\u2013\u2014-]\s*|$)', re.I | re.ASCII)


@dataclass
class Choice:
    shot: str
    at: str
    files: list     # by their numbers


def _days(shots, sent):
    """{(shot, day): ({number: showing}, files whose number was shown again)}; `sent` is newest first"""
    days = {}
    for s in sorted(reversed(sent), key=lambda s: s.at):
        mark = _MARK.match(s.note)
        shot = mark and (film.first(shots, file=s.file) or film.first(shots, text=s.note))
        if not shot:
            continue
        by_number, gone = days.setdefault((shot, s.at[:10]), ({}, []))
        was = by_number.get(int(mark[1]))
        if was and was.file != s.file:
            gone.append(was.file)
        by_number[int(mark[1])] = s
    return days


def _is_choice(showings):
    return len({s.file for s in showings}) > 1


def offered(shots, sent):
    """The newest choice of each shot."""
    newest = {}
    for (shot, _), (by_number, _) in _days(shots, sent).items():
        options = [s for _, s in sorted(by_number.items())]
        at = max(s.at for s in options)
        if _is_choice(options) and (shot not in newest or at >= newest[shot].at):
            newest[shot] = Choice(shot, at, [s.file for s in options])
    return list(newest.values())


def replaced(shots, sent):
    """The options another file took the number of: they are not asked about on their own."""
    return {f for by_number, gone in _days(shots, sent).values() if _is_choice(by_number.values()) for f in gone}


def offered_then(shots, sent, shot, at):
    """The files of the choice this shot had at that time; [] where it had none."""
    return next((c.files for c in offered(shots, [s for s in sent if s.at <= at]) if c.shot == shot), [])
