"""What still waits for the patron, and what they loved."""
import json

from greenlight.commands import _film
from greenlight.core import notes, verdicts, waiting as rule
from greenlight.disk import read


def hearts(production):
    return json.loads(read(production.hearts) or '[]')


def all_verdicts(production):
    """[(page, verdict)], each page newest first"""
    return [(p, v) for p in production.verdict_pages() for v in verdicts.verdicts(read(p))]


def seen(production):
    """The pages the rule reads."""
    return rule.Seen(shots=_film.shots(production), sent=verdicts.sent(read(production.sent)),
                     judged=[v for _, v in all_verdicts(production)], loved={h.get('hash') for h in hearts(production)},
                     notes=notes.notes(read(production.notes)))


def waiting(production):
    """The showings that wait for their word, newest first."""
    return rule.waiting(seen(production), _there(production))


def answered(production):
    """The shots whose newest choice is over."""
    return [c.shot for c, is_open in rule.choices_now(seen(production), _there(production)) if not is_open]


def _there(production):
    return lambda file: (production.top / file).is_file()
