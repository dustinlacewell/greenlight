"""The patron's notes and the questions put to them (docs/formats/notes.md, questions.md)."""
import re
from dataclasses import dataclass

NOTE = re.compile(r'^- \[( |x)\] (\S+ \S+) \| ([^|]+?) \| (.*)$')
# when the answer came; older answers have no time
ANSWERED_AT = re.compile(r' \(\d{4}-\d\d-\d\d \d\d:\d\d\)$')


@dataclass
class Note:
    at: str
    about: str
    words: str
    answer: str
    line: str

    @property
    def files(self):
        m = re.search(r'\[on (`[^\]]+)\]', self.words)
        return re.findall(r'`([^`]+)`', m[1]) if m else []

    @property
    def is_choice(self):
        return bool(re.match(r'(Picked options? |None of the )', self.words))


def notes(page):
    out = []
    for line in page.split('\n'):
        if m := NOTE.match(line):
            words, _, answer = m[4].partition(' -> ')
            out.append(Note(m[2], m[3], words, ANSWERED_AT.sub('', answer) if m[1] == 'x' else '', line))
    return out


def answered(line, answer, at):
    return line.replace('- [ ]', '- [x]', 1) + f' -> {answer} ({at})'


def question(at, sign, asked, first, second, pick, about, picture=''):
    lines = [f'## {at} | q-{sign}', f'- **question:** {asked}', f'- **first:** {first}', f'- **second:** {second}',
             f'- **our pick:** {pick}', f'- **about:** {about}']
    if picture:
        lines.append(f'- **picture:** `{picture}`')
    return '\n'.join(lines) + '\n'


def questions(page):
    """[(sign, question, answer)], newest first; answer '' while it waits"""
    out = []
    for block in re.split(r'^(?=## )', page, flags=re.M)[1:]:
        name = re.search(r'\| (q-\w+)', block)
        asked, answer = (re.search(rf'^- \*\*{k}:\*\* (.*)$', block, re.M) for k in ('question', 'answer'))
        if name and asked:
            out.append((name[1], asked[1], answer[1] if answer else ''))
    return out
