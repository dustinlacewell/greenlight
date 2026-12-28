"""What a maker learned, and what was asked of others (docs/formats/look-backs.md)."""
import re

ANSWER = re.compile(r'(changed|refused|waits|let go): \S')
OPEN_LINE = re.compile(r'- \[ \] ([a-z][a-z, -]*?): ')
FILE = re.compile(r'[\w./-]*\w\.\w{1,5}\b')


def changed_files(text):
    """Every file named after `changed:`"""
    return [f for line in re.findall(r'changed: (.*)', text) for f in FILE.findall(line)]


def learned_nothing(text):
    """A whole sentence that says why there was nothing to change."""
    return bool(re.search(r'^Nothing new: \S+( \S+){7}', text, re.M))


def lesson(text):
    """The one sentence for the patron."""
    m = re.search(r'^We learned .+$', text, re.M)
    return m[0] if m else ''


def asked_of(line, departments):
    """The departments an open line speaks to; [] when it is not one."""
    m = OPEN_LINE.match(line)
    who = re.split(r', ?| and ', m[1]) if m else []
    return who if who and set(who) <= set(departments) else []


def open_lines(text, departments):
    return [line for line in text.split('\n') if asked_of(line, departments)]


def answered(line, answer):
    return line.replace('- [ ]', '- [x]', 1) + f' -> {answer}'


def form(job, day):
    return f"""---
what: look-back on {job}: the one thing worth knowing
state: raw
basis: seen
from: {job}, {day}
---
# {job}

1. **What happened:**
2. **Changed:** What is different for the next maker? Name the file: a page, a check or a tool.
3. **For others:** one line each, `- [ ] DEPARTMENT: what and why`

We learned ..., so from now on ...
"""


def unfinished(text):
    """What the form still lacks."""
    if not re.search(r'^1\. \*\*What happened:\*\* \S', text, re.M) and 'We learned ...' in text:
        yield 'the look-back is still the empty form'
    elif not lesson(text) or 'We learned ...' in text:
        yield 'the look-back lacks its last sentence: "We learned ..., so from now on ..."'
