"""cases/settings.json: the same files are read here by the command and by the site in site/test/greenlight-json.test.ts."""
import json
import tempfile
import unittest
from pathlib import Path

from studio import TOP

from greenlight.disk import Refusal, read
from greenlight.production import Production

CASES = json.loads(read(TOP / 'cases' / 'settings.json'))


class Settings(unittest.TestCase):
    def test_the_settings_as_they_are_read(self):
        from greenlight.core.settings import read_settings
        for case in CASES:
            with self.subTest(case['why']):
                self.assertEqual(read_settings(case['page']), case['read'])

    def test_a_production_takes_them_or_says_why_not(self):
        for case in filter(lambda c: c['page'], CASES):     # an empty file is no production for the command
            with self.subTest(case['why']), tempfile.TemporaryDirectory() as folder:
                (Path(folder) / 'greenlight.json').write_text(case['page'], encoding='utf-8')
                try:
                    Production(folder)
                    said = None
                except Refusal as no:
                    said = str(no)
                self.assertEqual(said, case['read'].get('refused'))
