"""What a maker learned, and what was asked of others (docs/formats/look-backs.md)."""
import re

ANSWER = re.compile(r'(changed|refused|waits|let go): \S')
OPEN_LINE = re.compile(r'- \[ \] ([a-z][a-z, -]*?): ')
FILE = re.compile(r'[\w.-]+(?:/[\w.-]+)+|[\w-]+\.\w{1,5}\b')
WON = re.compile(r'^[\W\d]*Won:\W*(.+?) *-> *kept:\W*(\S+)', re.M)
REASON = r'(\S+(?: \S+){7}.*)$'        # a whole sentence: eight words at least
FEWEST_WORDS = 5


def changed_files(text):
    """Every file named after `changed:`, each once"""
    named = [f.rstrip('.') for line in re.findall(r'changed: ?(.*)', text) for f in FILE.findall(line)]
    return list(dict.fromkeys(named))


def nothing_new(text):
    """Why there was nothing to change, when that is said in a whole sentence."""
    return _said('Nothing new', text)


def won(text):
    """[(what was won, the file where it is kept)]"""
    return [(what.strip(' *_`"'), file.strip('`.,;:)*')) for what, file in WON.findall(text) if len(what.split()) >= FEWEST_WORDS]


def nothing_won(text):
    return _said('Nothing won', text)


def _said(opening, text):
    found = re.search(rf'^{opening}: {REASON}', text, re.M)
    return found[1] if found else ''


def learned(text):
    """The one sentence for the director."""
    found = re.findall(r'^[*_"]*(We learned\b.+?\bso from now on\b.+)$', text, re.M)
    return re.sub(r'[*_`"]', '', found[-1]).strip() if found and 'We learned ...' not in text else ''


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
3. **Won:** Which look, trick or tool is there now that we did not have? Each on a line of its own, and kept where others can call it: in stock or in a master.

Won: ... -> kept: ...

4. **For others:** one line each, `- [ ] DEPARTMENT: what and why`

We learned ..., so from now on ...
"""


def lacks(text, fresh, changed, kept):
    """Why a job with this look-back may not be handed in yet. `fresh`: written for this piece. `changed`: how many of the pages
    it names are truly different. `kept`: how many of the things it won truly stand where it says."""
    if not re.search(r'^1\. \*\*What happened:\*\* \S', text, re.M) and 'We learned ...' in text:
        yield 'the look-back is still the empty form'
        return
    if not fresh:
        yield 'the look-back is older than this piece: look back on what happened since'
    if not learned(text):
        yield 'the look-back lacks its last sentence: "We learned ..., so from now on ..."'
    if not changed and not nothing_new(text):
        yield ('the look-back names no file that was really changed since the job began: "changed: FILE". '
               'A lesson counts when the next maker is handed a different page, check or tool: something of a department, of stock or a master. '
               'If there was nothing to learn, say why: "Nothing new: ..."')
    if len(won(text)) > kept:
        yield 'the look-back says that something was won, and nothing new stands where it says it is kept: a card in stock, or a master'
    if not won(text) and not nothing_won(text):
        yield ('what did you win? One line for each new look, trick or tool, so that the next maker calls it and nobody pays for it twice: '
               '"Won: what, in plain words -> kept: FILE". Or "Nothing won: ..." and why')
