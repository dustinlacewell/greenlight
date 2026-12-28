"""What still waits for the patron, and what they loved."""
import json

from greenlight.core import notes, verdicts
from greenlight.disk import read


def hearts(production):
    return json.loads(read(production.hearts) or '[]')


def all_verdicts(production):
    """[(page, verdict)], each page newest first"""
    return [(p, v) for p in production.verdict_pages() for v in verdicts.verdicts(read(p))]


def waiting(production):
    judged = {v.file for _, v in all_verdicts(production)}
    answered = {f for n in notes.notes(read(production.notes)) if n.is_choice for f in n.files}
    loved = {h.get('hash') for h in hearts(production)}
    return verdicts.waiting(verdicts.sent(read(production.sent)), judged, loved, answered)
