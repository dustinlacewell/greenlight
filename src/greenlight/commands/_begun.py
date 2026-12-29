"""Writing down who began."""
from greenlight.core import jobs
from greenlight.core.pages import top
from greenlight.disk import Refusal, append_line, read, rewrite

TITLE = top('who read the vision, the place and the department before a job', 'raw', 'checked', 'written by greenlight begin', 'Begun')


def note(production, job, place, departments):
    """A job that begins again keeps its place; the newest line counts."""
    before = jobs.newest_begun(read(production.begun), job)
    if before and before.place != place:
        raise Refusal(f'`{job}` was the name of a job at {before.place}. A name is never used twice.')
    if not production.begun.exists():
        rewrite(production.begun, lambda text: text or TITLE)
    append_line(production.begun, jobs.begun_line(production.now(), job, place, departments))
    for department in departments:
        _journal(production, department)


def _journal(production, department):
    if not production.journal(department).exists():
        rewrite(production.journal(department), lambda text: text or EMPTY.format(d=department))


NOBODY = 'NOBODY HAS WRITTEN HERE YET'
EMPTY = '---\nwhat: what {d} is after in this film, what it can do now, and what it tries next\nstate: raw\nbasis: memory\nfrom: laid down by greenlight begin\n---\n# Journal of {d}\n\n' + NOBODY + '''. The first maker removes this line and writes the page. It is rewritten, never added to; 900 words at most.

## What we are after

## What we can do now

## What we can't do yet, worst first

## What we try next, and how somebody else can check that we got there

## What we argue about
'''
