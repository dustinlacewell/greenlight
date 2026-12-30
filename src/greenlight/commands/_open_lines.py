"""Everything that waits for an answer of the crew, from three kinds of pages, in one shape."""
from dataclasses import dataclass
from typing import Callable

from greenlight.commands.look_back import open_lines as asked_of_departments
from greenlight.core import lookbacks, notes, verdicts
from greenlight.core.signs import sign
from greenlight.disk import TEXT, Refusal, change_page, read


@dataclass
class Open:
    kind: str
    sign: str
    text: str
    close: Callable

    def __str__(self):
        return f'{self.sign}  {self.kind}: {self.text}'


def open_lines(production):
    return [*of_notes(production), *of_verdicts(production), *of_departments(production)]


def replace_line(page, old, new):
    def change(text):
        if old not in text:
            raise Refusal('The line changed in the meantime. Look again: greenlight answer')
        return text.replace(old, new, 1)
    change_page(page, TEXT, change)


def of_notes(production):
    page = production.notes
    for n in notes.notes(read(page)):
        if not n.answer and n.line.startswith('- [ ]'):
            yield Open('note', sign(n.line), f'{n.about}: {n.words} ({n.at})',
                       lambda words, n=n: replace_line(page, n.line, notes.answered(n.line, words, production.now())))


def of_verdicts(production):
    for page in production.verdict_pages():
        for block in verdicts.blocks(read(page)):
            v = verdicts.parse(block)
            if v and not v.came_of_it and production.counts(v.at):
                yield Open('verdict', sign(block), f'{v.grade} "{v.words}" {v.work} ({v.at})',
                           lambda words, page=page, block=block: change_page(page, TEXT, lambda text: verdicts.with_answer(text, block, words, production.now())))


def of_departments(production):
    def close(words, page, line):
        if not lookbacks.ANSWER.match(words):
            raise Refusal('Begin with one of: "changed: FILE", "refused: why", "waits: on whom", "let go: why"')
        if words.startswith('changed:') and not any(production.page_named(f) for f in lookbacks.changed_files(words)):
            raise Refusal('There is no such file: ' + words[9:])
        replace_line(page, line, lookbacks.answered(line, words))
    for page, line in asked_of_departments(production, production.department_names()):
        yield Open('asked', sign(line), f'{line[6:]} ({page.stem})', lambda words, page=page, line=line: close(words, page, line))
