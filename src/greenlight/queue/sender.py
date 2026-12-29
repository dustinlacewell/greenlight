"""Is the command that sent this job still there? A job outlives it (job.py). One that draws through a Hand ends by itself then,
before its next launch: so whoever stops the command stops the job, and never in the middle of a launch."""
import contextlib
import json
import os

from greenlight.queue.lock import is_held
from greenlight.queue.tickets import drop, new_ticket

SENDER = 'GREENLIGHT_SENDER'


@contextlib.contextmanager
def at_home(folder, words):
    """Yields what the job needs in its environment to know us"""
    we = new_ticket(folder / 'senders')
    we.write(json.dumps(words))
    try:
        yield {SENDER: str(we.path)}
    finally:
        drop(we)


def is_gone(environment=os.environ):
    page = environment.get(SENDER)
    return bool(page) and not is_held(page)
