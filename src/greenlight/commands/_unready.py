"""Why a job may not be handed in yet. Empty: the maker began, wanted something, learned something, and changed something."""
import re
from datetime import datetime, timedelta

from greenlight.commands._begun import NOBODY
from greenlight.core import jobs, lookbacks
from greenlight.disk import mtime, read

EXAM_AFTER_JOBS = 3
EXAM_EVERY_DAYS = 7


def unready(production, job):
    begun = jobs.newest_begun(read(production.begun), job)
    if not begun:
        return [f'the maker of {job} never ran `greenlight begin`, so the vision, the place and the craft were not read']
    since = production.when(begun.at).timestamp()
    out = []
    if not any(w.job == job for w in jobs.wants(read(production.wants))):
        out.append(f'the maker wanted nothing of their own: greenlight want {job} "I want ..."')
    out += look_back(production, job, since)
    for department in begun.departments:
        out += journal(production, department, since) + exam(production, department)
    return out


def look_back(production, job, since):
    page = production.look_back(job)
    text = read(page)
    if not text or mtime(page) < since:
        return [f'no look-back of this job: greenlight look-back {job}']
    out = list(lookbacks.unfinished(text))
    named = [production.page_named(f) for f in lookbacks.changed_files(text)]
    changed = [f for f in named if f and f != page.resolve() and mtime(f) >= since]
    if not changed and not lookbacks.learned_nothing(text):
        out.append('the look-back names no file that was really changed since the job began: "changed: FILE". '
                   'A lesson counts when the next maker is handed a different page, check or tool. '
                   'If there was nothing to learn, say why: "Nothing new: ..."')
    return out


def journal(production, department, since):
    text = read(production.journal(department))
    if not text or NOBODY in text:
        return [f'the journal of {department} is still empty: {production.shown(production.journal(department))}']
    if mtime(production.journal(department)) < since:
        return [f'nobody touched the journal of {department} in this job. What can it do now that it could not before? {production.shown(production.journal(department))}']
    return []


def exam(production, department):
    done = sum(department in b.departments for b in jobs.begun(read(production.begun)))
    age = days_since_exam(production, department)
    if age is None and done >= EXAM_AFTER_JOBS:
        return [f'{department} has begun {done} jobs and never sat its exam: {exam_page(production, department)}']
    if age is not None and age > EXAM_EVERY_DAYS:
        return [f'{department} sat no exam for {age} days: {exam_page(production, department)}']
    return []


def exam_page(production, department):
    pages = [layer / 'exam.md' for layer in reversed(production.layers(department))]
    return production.shown(next((p for p in pages if p.is_file()), pages[0]))


def days_since_exam(production, department):
    """Exam results are table rows with a day like 2027-03-02 in departments/DEPARTMENT/exam*.md of this production."""
    folder = production.departments / department
    text = '\n'.join(read(p) for p in [*folder.glob('exam*.md'), *folder.glob('exam/*.md')])
    days = [day for row in re.findall(r'^\|.*$', text, re.M) for day in re.findall(r'\b\d{4}-\d\d-\d\d\b', row)]
    if not days:
        return None
    return (production.clock() - datetime.strptime(max(days), '%Y-%m-%d')) // timedelta(days=1)
