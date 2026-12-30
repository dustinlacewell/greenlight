"""The shared craft, the template and the docs: every page has its head, and every link leads somewhere."""
import re
import unittest

import studio
from greenlight.cli import NAMES
from greenlight.core import pages

# The command written in TypeScript has all of these and some that the Python never got.
EVERY = {*NAMES, 'help', *re.findall(r"^    '?([a-z-]+)'?: ", (studio.TOP / 'command/list.ts').read_text(encoding='utf-8'), re.M)}
LINK = re.compile(r'\]\((?!https?:|#)([^)#\s]+)')


def text(page):
    return page.read_text(encoding='utf-8')


def markdown(*folders):
    return [p for f in folders for p in (studio.TOP / f).rglob('*.md')]


class Repository(unittest.TestCase):
    def test_every_craft_page_says_what_it_is(self):
        found = markdown('craft')
        self.assertGreater(len(found), 60)
        self.assertEqual({p.name: pages.faults(text(p)) for p in found if pages.faults(text(p))}, {})

    def test_every_department_is_whole(self):
        for folder in (studio.TOP / 'craft').iterdir():
            with self.subTest(folder.name):
                for name in ('department.md', 'exam.md', 'exam-answers.md'):
                    self.assertTrue((folder / name).is_file(), name)
                self.assertGreaterEqual(len(list((folder / 'handbook').glob('*.md'))), 3)
                self.assertTrue(list((folder / 'checks').glob('*.md')))

    def test_every_link_leads_somewhere(self):
        lost = [f'{p.name}: {to}' for p in [*markdown('craft', 'docs'), *studio.TOP.glob('*.md')]
                for to in LINK.findall(re.sub(r'```.*?```', '', text(p), flags=re.S)) if not (p.parent / to).exists()]
        self.assertEqual(lost, [])

    def test_every_command_that_a_page_names_exists(self):
        for page in [*markdown('craft', 'docs', 'src/greenlight/template'), *studio.TOP.glob('*.md')]:
            if 'future-work' in page.parts:      # proposals speak of commands that are not built
                continue
            for name in re.findall(r'`greenlight ([a-z-]+)', text(page)):
                with self.subTest(page=page.name):
                    self.assertIn(name, EVERY)


class Help(studio.Studio):
    def test_every_command_has_help(self):
        for name in NAMES:
            with self.subTest(name):
                self.assertIn(f'greenlight {name}', self.yes('help', name))


if __name__ == '__main__':
    unittest.main()
