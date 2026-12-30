"""What of everything that was shown still waits for the patron's word (docs/formats/sent-list.md). The site's twin is
core/rules/waiting.ts."""
import re
from dataclasses import dataclass
from datetime import datetime

from greenlight.core import answers, choices, kinds, shots as film, verdicts
from greenlight.core.times import STAMP

AGAIN = 30 * 60     # a showing this much later, of the same kind and thing, takes the place of an earlier one


@dataclass
class Seen:
    """The pages, read."""
    shots: list
    sent: list          # newest first
    judged: list        # verdicts
    loved: set          # marks of the hearts
    notes: list         # oldest first


def work_of(file):
    """What a file is a version of: its folder and its name up to the first number."""
    folder, _, name = file.rpartition('/')
    name = re.sub(r'\.[^.]+$', '', name)
    return f'{folder}/' * bool(folder) + re.sub(r'[-_ ]+$', '', re.sub(r'\d.*$', '', name))


def standing(sent, shots):
    """The showings that may still be asked about, newest first, each file once: all but those a later one of the same
    kind and the same shot (where it is of no shot: the same work) has taken the place of."""
    shown = sorted(sent, key=lambda s: s.at, reverse=True)
    thing = lambda s: (kinds.of(s.file), film.first(shots, s.file, s.note) or work_of(s.file))
    latest = {}
    for s in shown:
        latest.setdefault(thing(s), s.at)
    seen, out = set(), []
    for s in shown:
        if s.file not in seen:
            seen.add(s.file)
            if _seconds(s.at, latest[thing(s)]) <= AGAIN:
                out.append(s)
    return out


def _seconds(earlier, later):
    try:
        return (datetime.strptime(later, STAMP) - datetime.strptime(earlier, STAMP)).total_seconds()
    except ValueError:
        return 0


def said(seen):
    """{file: when they last answered it in a note}. Any word on a file is an answer; a frame they drew on is not, unless
    the drawing was the answer. The answer to a choice answers every option it names, and every option the shot had then."""
    taken = answers.taken_back(n.spoken for n in seen.notes)
    out = {}
    for n in seen.notes:
        line = n.spoken
        if line.startswith(answers.TOOK) or line in taken or n.marked and not answers.by_drawing(line):
            continue
        files = n.files if n.is_choice or (len(n.files) == 1 and not n.files[0].endswith('/')) else []
        if answers.decides(line):
            files = files + choices.offered_then(seen.shots, seen.sent, n.about, n.at)
        for f in files:
            out[f] = max(n.at, out.get(f, ''))
    return out


def choices_now(seen, there):
    """[(choice, is it still open)]; `there(file)`: an option whose file is gone is left out."""
    shown = ((c, [f for f in c.files if kinds.of(f) and there(f)]) for c in choices.offered(seen.shots, seen.sent))
    return [(choices.Choice(c.shot, c.at, files), _open(seen, c.shot, c.at, files)) for c, files in shown if len(files) > 1]


def _open(seen, shot, at, files):
    own = next(s for s in seen.shots if s.id == shot)
    judged = {v.file for v in seen.judged}
    standing_line = answers.standing(n.spoken for n in seen.notes if n.about == shot and n.at >= at)
    return not (own.pick in files or answers.settles(standing_line) or all(f in judged for f in files) or _went_on(seen, own, at, files))


def _went_on(seen, shot, at, files):
    """They judged something else of the same shot that came to them later: the work went on."""
    later = {s.file for s in seen.sent if s.at > at and s.file not in files}
    return any(v.grade in verdicts.GRADES and v.file in later and film.matches(shot, v.file, v.title) for v in seen.judged)


def waiting(seen, there):
    """The showings that wait, newest first: those on their own, and the options of each open choice."""
    now = choices_now(seen, there)
    asked = {f for c, is_open in now if is_open for f in c.files}
    in_choice = choices.replaced(seen.shots, seen.sent) | {f for c, _ in now for f in c.files}
    judged, words = {v.file for v in seen.judged}, said(seen)
    alone = {(s.file, s.at) for s in standing(seen.sent, seen.shots)
             if s.file not in in_choice and s.file not in judged and s.mark not in seen.loved and words.get(s.file, '') < s.at}
    out = {}
    for s in seen.sent:
        if s.file in asked or (s.file, s.at) in alone:
            out.setdefault(s.file, s)
    return list(out.values())
