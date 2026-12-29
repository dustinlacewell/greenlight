"""Who began, what they wanted, and the board (docs/formats/begun.md, board.md)."""
import re
from dataclasses import dataclass

PARKED = 'parked'     # put down with its page and its pictures; somebody goes on with it later
NOT_RUNNING = ('taken', 'dropped', 'waits', PARKED)
NAME = re.compile(r'[a-z0-9][a-z0-9-]*')


@dataclass
class Begun:
    at: str
    job: str
    place: str
    departments: list


@dataclass
class Want:
    at: str
    job: str
    words: str
    signed: bool
    line: str


@dataclass
class Row:
    place: str
    stage: str
    who: str
    began: str
    minutes: int
    hands_over: str

    @property
    def runs(self):
        return self.stage not in NOT_RUNNING

    def __str__(self):
        cells = (self.place, self.stage, self.who, self.began, self.minutes, self.hands_over)
        return '| ' + ' | '.join(str(c).replace('|', '/') for c in cells) + ' |'


def begun_line(at, job, place, departments):
    return f'- {at} | {job} | {place} | {" ".join(departments)}\n'


def begun(page):
    found = re.findall(r'^- (\S+ \S+) \| (\S+) \| (\S+) \| (.*)$', page, re.M)
    return [Begun(at, job, place, ds.split()) for at, job, place, ds in found]


def newest_begun(page, job):
    return next((b for b in reversed(begun(page)) if b.job == job), None)


def wants(page):
    out = []
    for line in page.split('\n'):
        if m := re.match(r'- \[( |x)\] (\S+ \S+) \| (\S+) \| (.*)$', line):
            out.append(Want(m[2], m[3], m[4], m[1] == 'x', line))
    return out


def rows(page):
    """The board's jobs, in order. A row counts if it has six cells and the fourth is a time."""
    return [r for r in map(_row, page.split('\n')) if r]


def _row(line):
    cells = [c.strip() for c in line.strip().strip('|').split('|')]
    if len(cells) != 6 or not re.match(r'(\d{4}-)?\d\d-\d\d \d\d:\d\d', cells[3]):
        return None
    minutes = re.match(r'\d+', cells[4])
    return Row(*cells[:4], int(minutes[0]) if minutes else 0, cells[5])


def with_stage(page, job, stage, now):
    """The page with this job at a new stage; one that lay still and goes on begins anew. None: no such job"""
    lines = page.split('\n')
    for i, line in enumerate(lines):
        row = _row(line)
        if row and row.who == job:
            lay_still, row.stage = not row.runs, stage
            if lay_still and row.runs:
                row.began = now
            lines[i] = str(row)
            return '\n'.join(lines)
    return None
