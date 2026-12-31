"""A production in a temporary folder, and the command called on it as an agent calls it."""
import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

TOP = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(TOP / 'src'))

from greenlight.cli import main  # noqa: E402
from greenlight.disk import read, write  # noqa: E402


class Studio(unittest.TestCase):
    settings = None     # the text of greenlight.json, when a test wants its own

    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.top = Path(folder.name).resolve() / 'low-tide'
        self.set('GREENLIGHT_CONFIG', None)
        self.set('GREENLIGHT_HOLDS', None)
        self.set('GREENLIGHT_CRAFT', None)
        self.set('BASH_MAX_OUTPUT_LENGTH', None)
        self.set('GREENLIGHT_PRODUCTION', str(self.top))
        self.lay_down()

    def lay_down(self):
        self.yes('init', str(self.top), '--name', 'Low Tide')
        self.change('studio/vision/the-work.md', 'FILL THIS IN', 'The sea goes out and does not come back.')

    def set(self, name, value):
        before = os.environ.get(name)
        self.addCleanup(lambda: os.environ.pop(name, None) if before is None else os.environ.__setitem__(name, before))
        os.environ.pop(name, None)
        if value is not None:
            os.environ[name] = value

    # ---- calling it
    def call(self, *words):
        """(exit code, everything it printed)"""
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            code = main([str(w) for w in words])
        return code, out.getvalue()

    def yes(self, *words):
        code, said = self.call(*words)
        self.assertEqual(code, 0, f'{words}\n{said}')
        return said

    def no(self, *words):
        code, said = self.call(*words)
        self.assertEqual(code, 1, f'{words}\n{said}')
        return said

    # ---- its pages
    def settings_page(self):
        return Path(os.environ.get('GREENLIGHT_CONFIG') or self.top / 'greenlight.json')

    def settings_now(self):
        return json.loads(read(self.settings_page()))

    def settle(self, **new):
        """Changes greenlight.json, wherever it lies"""
        write(self.settings_page(), json.dumps({**self.settings_now(), **new}))

    def page(self, name):
        return read(self.top / name)

    def write(self, name, text):
        write(self.top / name, text)
        return name

    def change(self, name, old, new):
        text = self.page(name)
        self.assertIn(old, text)
        self.write(name, text.replace(old, new))
