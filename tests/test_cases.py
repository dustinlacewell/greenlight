"""The cases of cases/: the same pages are read here by the command and by the site in site/test/cases.test.ts."""
import json
import shutil
import tempfile
import unittest
from pathlib import Path

from studio import TOP, Studio

from greenlight.commands._waiting import answered, waiting
from greenlight.core import feed, jobs, notes, verdicts
from greenlight.disk import append_line, read
from greenlight.production import Production

CASES = TOP / 'cases'
READS = {
    'board': lambda page: [dict(place=r.place, who=r.who, runs=r.runs) for r in jobs.rows(page)],
    'notes': lambda page: [dict(about=n.about, open=not n.answer, answersChoice=n.is_choice, files=n.files) for n in notes.notes(page)],
    'verdicts': lambda page: [dict(title=v.title, file=v.file, grade=v.grade, words=v.words) for v in verdicts.verdicts(page)],
}


def listed(name):
    return json.loads(read(CASES / f'{name}.json'))


class Cases(unittest.TestCase):
    def folder(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        return Path(folder.name)

    def test_one_page(self):
        for name, reads in READS.items():
            for case in listed(name):
                with self.subTest(f'{name}: {case["why"]}'):
                    self.assertEqual(reads(case['page']), case['read'])

    def test_a_line_added_to_a_page(self):
        for case in listed('feed-append'):
            with self.subTest(case['why']):
                page = self.folder() / 'feed.jsonl'
                page.write_bytes(case['before'].encode('utf-8'))
                append_line(page, case['add'])
                self.assertEqual([e.id for e in feed.parse(read(page))], case['ids'])

    def test_over_several_pages(self):
        for case in sorted((CASES / 'waiting').iterdir()):
            expected = json.loads(read(case / 'expected.json'))
            with self.subTest(f'{case.name}: {expected["why"]}'):
                top = self.folder() / case.name
                shutil.copytree(case, top)
                (top / 'greenlight.json').write_text('{}', encoding='utf-8')
                production = Production(top)
                self.assertEqual(sorted(s.file for s in waiting(production)), expected['waiting'], 'waiting')
                self.assertEqual(sorted(answered(production)), expected['answered'], 'choices that are answered')


class Watched(Studio):
    def test_a_verdict_that_names_no_file_reaches_the_director(self):
        unnamed = next(c for c in listed('verdicts') if c['read'] and not c['read'][0]['file'])
        self.call('watch', '--wait', 0)
        (self.top / 'studio/verdicts').mkdir(parents=True, exist_ok=True)
        (self.top / 'studio/verdicts/harbour.md').write_text(unnamed['page'], encoding='utf-8')
        said = self.yes('watch', '--wait', 0)
        self.assertIn(unnamed['read'][0]['words'], said)
        self.assertIn(f'on "{unnamed["read"][0]["title"]}"', said)
